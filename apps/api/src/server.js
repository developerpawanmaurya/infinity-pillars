import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import bookingsRouter from './routes/bookings.js';
import careersRouter from './routes/careers.js';
import referralsRouter from './routes/referrals.js';
import contactRouter from './routes/contact.js';
import interviewCoachRouter from './routes/interviewCoach.js';

const app = express();
// Render sits behind a proxy; needed so req.ip is the visitor (rate limiting).
app.set('trust proxy', 1);
const port = Number(process.env.PORT || 3001);

app.use(cors());
app.use('/api/tools/interview-coach', express.json({ limit: '128kb' }));
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/bookings', bookingsRouter);
app.use('/api/careers/applications', careersRouter);
app.use('/api/referrals', referralsRouter);
app.use('/api/contact', contactRouter);
app.use('/api/tools/interview-coach', interviewCoachRouter);

app.use((error, _req, res, _next) => {
  console.error('[api] Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
