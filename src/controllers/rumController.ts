import {
  getRecordingEvents,
  getSessions,
  getSpans,
  getPages,
} from '../services/rum.service';
import { errorMessage } from '../constants';
import {
  fetchRecordingEventsSchema,
  getPagesSchema,
  getSessionsSchema,
  getSpanSchema,
} from '../validators/rum';

export const listSessions = async (req, res) => {
  try {
    await getSessionsSchema.validate(req.body);
    const result = await getSessions(req.body);
    res.send(result);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const fetchRecordingEvents = async (req, res) => {
  try {
    await fetchRecordingEventsSchema.validate(req.body);
    const result = await getRecordingEvents(req.body);
    res.send(result);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const fetchSpans = async (req, res) => {
  try {
    await getSpanSchema.validate(req.body);
    const spans = await getSpans(req.body);
    return res.json({
      spans,
      traceId: req.body.rumSessionId,
      isRUMSession: true,
    });
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};

export const fetchPages = async (req, res) => {
  try {
    await getPagesSchema.validate(req.body);
    const result = await getPages(req.body);
    res.send(result);
  } catch (e) {
    req.log.error(e);
    res.status(400).json({ message: errorMessage });
  }
};