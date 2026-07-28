# Community Assistance Portal

A mobile-friendly Next.js website where community members submit assistance requests and one authenticated administrator manages them.

## 1. Create Supabase
1. Create a free Supabase project.
2. Open **SQL Editor**, paste `supabase/schema.sql`, and run it.
3. Open **Authentication → Users → Add user** and create your administrator email/password.
4. Open **Project Settings → API** and copy the Project URL and anon/public key.

## 2. Configure locally
```bash
cp .env.example .env.local
npm install
npm run dev
```
Replace the values in `.env.local`. Visit `http://localhost:3000`.

Public request form: `/request`  
Private dashboard: `/admin`

## 3. Deploy free on Vercel
1. Upload this folder to a new GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Add both environment variables from `.env.local`.
4. Deploy.

## Security notes
- Row Level Security allows anonymous visitors to insert only.
- Visitors cannot read submissions.
- Authenticated users can read/update all requests, so only create admin users you trust.
- Do not collect SSNs, banking details, passwords, immigration documents, or medical records.

## Suggested next upgrades
- Custom organization name/logo
- CAPTCHA and spam protection
- Email confirmation
- Search, filters, notes, and Excel export
- Separate admin roles when another volunteer is added
