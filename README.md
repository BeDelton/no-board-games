# Mafia night

## Deploy
1. Put this folder in a GitHub repository.
2. In Vercel: Add New > Project, import it. Framework preset: Other. Deploy.
3. In the project's Storage tab, connect a Redis database that provides REDIS_URL.
4. Redeploy so the new environment variables are picked up.

## Run locally
    npx vercel link
    npx vercel env pull
    npx vercel dev

## Rules as built
- 4 to 20 players. The host plays too.
- Every living player picks someone at night (villagers' picks do nothing), so tapping gives nobody away.
- Mafia split votes are broken at random. Day vote ties eliminate nobody.
- Mafia wins when they equal or outnumber everyone else.
- Rooms expire 6 hours after the last change. Set REMEMBER_SESSION in public/index.html to true so refreshing keeps your seat.
