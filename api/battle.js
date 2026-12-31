// Fruit Battle on Vercel: wss://<the site>/api/battle
import { battleServer } from '../server/listen.js';
export default battleServer({ door: (req) => `wss://${req.headers.host}/api/battle` });
