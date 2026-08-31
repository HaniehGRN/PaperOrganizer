import 'dotenv/config';
import { createApp } from './app.js';
const port = Number(process.env.PORT ?? 3001);
createApp().listen(port, () => console.log(`Paper Organizer API listening on http://localhost:${port}`));
