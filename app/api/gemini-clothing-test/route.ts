import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { createClient } from '@/lib/supabase/server';

// Easily editable model configuration
const MODEL_NAME = 'gemini-3.5-flash-lite';

export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ success: false, error: 'Not found.' }, { status: 404 });
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: 'Authentication required.' },
        { status: 401 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: 'GEMINI_API_KEY is missing from environment variables.' },
        { status: 500 }
      );
    }

    const imagePath = path.join(process.cwd(), 'public', 'test-clothing.png');
    if (!fs.existsSync(imagePath)) {
      return NextResponse.json(
        { success: false, error: 'Test image public/test-clothing.png not found.' },
        { status: 404 }
      );
    }

    const imageBuffer = fs.readFileSync(imagePath);
    const base64Image = imageBuffer.toString('base64');

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [
        {
          inlineData: {
            mimeType: 'image/png',
            data: base64Image,
          },
        },
        'Analyze this clothing item. Infer only what can reasonably be determined from the image. If something cannot be determined reliably, use "other" or an empty array/string rather than inventing information.',
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            itemName: {
              type: 'STRING',
              description: 'Brief descriptive name of the clothing item',
            },
            category: {
              type: 'STRING',
              enum: ['tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'accessories'],
              description: 'General clothing category',
            },
            itemType: {
              type: 'STRING',
              description: 'Specific type of clothing item (e.g. t-shirt, jeans, hoodie)',
            },
            primaryColor: {
              type: 'STRING',
              description: 'Dominant primary color',
            },
            secondaryColors: {
              type: 'ARRAY',
              items: { type: 'STRING' },
              description: 'Secondary or accent colors present in the item',
            },
            pattern: {
              type: 'STRING',
              enum: ['solid', 'striped', 'checked', 'floral', 'graphic', 'polka_dot', 'animal_print', 'other'],
              description: 'Pattern type of the clothing item',
            },
            styles: {
              type: 'ARRAY',
              items: {
                type: 'STRING',
                enum: ['casual', 'formal', 'streetwear', 'sporty', 'traditional', 'party', 'minimal', 'other'],
              },
              description: 'Applicable fashion styles',
            },
          },
          required: [
            'itemName',
            'category',
            'itemType',
            'primaryColor',
            'secondaryColors',
            'pattern',
            'styles',
          ],
        },
      },
    });

    const parsedResult = response.text ? JSON.parse(response.text) : null;

    return NextResponse.json({
      success: true,
      modelUsed: MODEL_NAME,
      data: parsedResult,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}
