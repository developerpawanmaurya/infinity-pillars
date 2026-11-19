import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import bookingsRouter from './routes/bookings.js';
import careersRouter from './routes/careers.js';
import referralsRouter from './routes/referrals.js';
import contactRouter from './routes/contact.js';
import toolsRouter from './routes/tools.js';

const app = express();
// Render sits behind one proxy hop; this makes req.ip the visitor's address
// so the per-IP limits on /api/tools work.
app.set('trust proxy', 1);
const port = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/bookings', bookingsRouter);
app.use('/api/careers/applications', careersRouter);
app.use('/api/referrals', referralsRouter);
app.use('/api/contact', contactRouter);
app.use('/api/tools', toolsRouter);

app.use((error, _req, res, _next) => {
  console.error('[api] Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
