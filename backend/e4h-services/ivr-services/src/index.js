require('dotenv').config();
const path = require('path');
const express = require('express');
const ivrRouter = require('./routes/ivr');
const { contextPath } = require('./contextPath');

const app = express();
app.disable('x-powered-by');
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// All routes are served under CONTEXT_PATH (e.g. /ivr-services), or at root when unset.
const router = express.Router();
router.get('/health', (req, res) => res.json({ ok: true }));
router.use('/audio', express.static(path.join(__dirname, '..', 'audio')));
router.use('/audio-cache', express.static(path.join(__dirname, '..', 'audio_cache')));
router.use('/ivr', ivrRouter);
app.use(contextPath || '/', router);

const port = process.env.PORT || 3000;
app.listen(port, () => {
    console.log(`Setu IVR backend listening on port ${port}`);
});
