import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { buildTripDayPlan } from './plannerService.js';
import { ProduckError } from './produckClient.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasProduckKey: Boolean(
      process.env.PRODUCK_API_KEY && process.env.PRODUCK_API_KEY !== 'your_produck_api_key_here'
    ),
  });
});

app.get('/api/plan', async (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  if (!city) {
    return res.status(400).json({ error: 'Please provide a city name (?city=Tokyo).' });
  }

  try {
    const plan = await buildTripDayPlan(city);
    return res.json(plan);
  } catch (err) {
    if (err instanceof ProduckError) {
      return res.status(err.status).json({ error: err.message, details: err.details });
    }
    return res.status(500).json({ error: err.message || 'Unexpected server error.' });
  }
});

const clientDistPath = path.resolve(__dirname, '../../client/dist');
app.use(express.static(clientDistPath));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  const indexHtml = path.join(clientDistPath, 'index.html');
  if (fs.existsSync(indexHtml)) {
    return res.sendFile(indexHtml);
  }
  return next();
});

app.listen(PORT, () => {
  console.log(`Trip Day Planner API listening on http://localhost:${PORT}`);
});
