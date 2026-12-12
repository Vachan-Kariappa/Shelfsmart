import { createApp } from "./app.js";
import { openDb } from "./db.js";

const db = openDb(process.env.DB_FILE ?? "shelfsmart.db");
const port = Number(process.env.PORT ?? 3001);
createApp(db).listen(port, () => console.log(`ShelfSmart API on http://localhost:${port}`));
