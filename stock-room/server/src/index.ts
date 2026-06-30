import express from 'express';
import cors from 'cors';
import path from 'path';
import apiRouter from './routes/api';

const app = express();
const PORT = process.env.PORT || 5001;

// Enable CORS and JSON body parser
app.use(cors());
app.use(express.json());

// API Routes
app.use('/api', apiRouter);

// Static client builds for production hosting
const clientBuildPath = path.join(__dirname, '../../../client/dist');
app.use(express.static(clientBuildPath));

// Fallback index.html for React Router SPA in production
app.get('*', (req, res, next) => {
  if (req.url.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(clientBuildPath, 'index.html'), (err) => {
    if (err) {
      res.status(200).send('StockRoom API is running. Client build files not loaded yet.');
    }
  });
});

app.listen(PORT, () => {
  console.log(`StockRoom Backend API server running at http://localhost:${PORT}`);
});
