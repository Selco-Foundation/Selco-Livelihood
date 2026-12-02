require('dotenv').config();
const path = require('path');
const express = require('express');
const ivrRouter = require('./routes/ivr');

const app = express();
app.disable('x-powered-by');
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/audio', express.static(path.join(__dirname, '..', 'audio')));
app.use('/audio-cache', express.static(path.join(__dirname, '..', 'audio_cache')));
app.use('/ivr', ivrRouter);

const port = process.env.PORT || 3000;
app.listen(port, () => {
    console.log(`Setu IVR backend listening on port ${port}`);
});
