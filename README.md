# ♡ Rack — Your Digital Wardrobe

<p align="center">
  <img src="https://img.shields.io/badge/status-live-7F2934?style=flat-square" alt="Live"/>
  <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js" alt="Next.js"/>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase"/>
</p>

<p align="center">
  <b>A little space for everything you wear.</b>
  <br/>
  Organise your closet, rediscover your clothes, and make getting dressed a little more delightful.
  <br/><br/>
  <a href="https://rack-self.vercel.app">✧ Explore Rack Live ✧</a>
</p>

---

## ୨୧ About Rack

Rack is a personal digital wardrobe designed to bring your physical closet into one organised, beautiful space.

From keeping track of your clothing collection to creating outfits and curating your favourite pieces, Rack makes wardrobe management feel effortless.

Think of it as your closet, just a little more organised.

## ✿ Features

### ♡ Your Digital Wardrobe
- Add clothing items with images and automatically recognise clothing details using AI.
- Organise pieces by category, colour and other attributes.
- Search, filter and sort your wardrobe.
- Mark favourite pieces and archive items you no longer use.
- Switch between grid, compact and list views.

### ♡ Collections
- Create personalised clothing collections.
- Add multiple garments to different collections.
- Rename, organise and manage your collections.
- Keep archived pieces separate from your active wardrobe.

### ♡ Outfit Builder
- Create outfits manually using items from your wardrobe.
- Arrange, resize, rotate and position clothing pieces.
- Save and revisit your outfit creations.
- Rename, duplicate, favourite and delete saved outfits.

### ♡ Dashboard
- Get an overview of your digital wardrobe.
- Explore wardrobe statistics and category distributions.
- Discover pieces from your collection.
- Keep track of your recently added clothing.

### ♡ Your Profile
- Personalise your account.
- Update your profile information.
- Manage your password and account settings.
- Secure authentication and password recovery.

### ♡ A Thoughtful Experience
- Minimal, editorial-inspired interface.
- Responsive layouts for different screen sizes.
- Background removal for clothing images.
- Private image storage.
- Smooth navigation and optimised image loading.

## ୨୧ Tech Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Full-stack React framework |
| React 19 | User interface |
| TypeScript | Type-safe development |
| Tailwind CSS v4 | Styling and responsive layouts |
| Supabase | Database, authentication and storage |
| PostgreSQL | Relational database |
| Google Gemini | AI-powered clothing recognition |
| Hugging Face Transformers | Background removal |
| Vercel | Deployment and hosting |
| Git & GitHub | Version control |

## ✧ Getting Started

Want to run Rack locally? Follow these steps.

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd rack
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the root directory and add:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
GEMINI_API_KEY=your_gemini_api_key
```

Make sure to use your own project credentials.

### 4. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## ♡ Project Structure

```text
rack/
├── app/
│   ├── (app)/
│   │   ├── dashboard/
│   │   ├── wardrobe/
│   │   ├── outfits/
│   │   └── profile/
│   ├── api/
│   ├── auth/
│   ├── login/
│   ├── signup/
│   └── page.tsx
│
├── components/
│   ├── dashboard/
│   ├── wardrobe/
│   ├── outfits/
│   ├── profile/
│   └── landing/
│
├── lib/
│   ├── auth/
│   ├── outfits/
│   ├── storage/
│   └── supabase/
│
├── types/
├── supabase/
│   └── migrations/
│
└── package.json
```

## ୨୧ Privacy & Security

Rack uses Supabase authentication and Row Level Security to protect user-owned data.

- Wardrobe images are stored in a private Supabase Storage bucket.
- Image access uses temporary signed URLs.
- Database access is scoped to authenticated users.
- Sensitive API credentials remain server-side.
- Authentication and password recovery are handled through Supabase.

## ✿ Live Demo

<p align="center">
  <a href="https://rack-self.vercel.app">
    <b>✧ Visit Rack — rack-self.vercel.app ✧</b>
  </a>
  <br/><br/>
  Take a look around and give your wardrobe a digital home.
</p>

---

<p align="center">
  Made with ♡, a little creativity, and lots of code.
  <br/><br/>
  <b>RACK</b>
  <br/>
  <i>Your closet, reimagined.</i>
</p>
