const http = require("node:http");
const { MongoClient } = require("mongodb");

const port = Number(process.env.PORT || 8080);
const client = new MongoClient(process.env.MONGO_URL || "mongodb://mongo:27017", {
  serverSelectionTimeoutMS: 2500
});
const db = client.db("ete");
const counters = db.collection("counters");

function send(res, status, type, body) {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}

function home(count) {
  return [
    "<!doctype html><html lang='en'><meta charset='utf-8'>",
    "<meta name='viewport' content='width=device-width,initial-scale=1'>",
    "<title>DevOps ETE Visit Tracker</title>",
    "<style>body{margin:0;background:#132638;color:#f2faf9;font-family:system-ui}",
    "main{max-width:40rem;margin:12vh auto;padding:2rem} h1{font-size:2.6rem}",
    "strong{display:block;color:#7ee1c9;font-size:4rem}p{line-height:1.6}</style>",
    "<main><p>MCA523-5 DevOps</p><h1>Visit Tracker</h1>",
    "<p>Vishwas Vashishtha · 2547255</p>",
    "<p>Total visits stored in MongoDB <strong>" + count + "</strong></p>",
    "</main></html>"
  ].join("");
}

const server = http.createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (req.method !== "GET") {
      return send(res, 405, "text/plain; charset=utf-8", "Method not allowed");
    }
    if (path === "/health") {
      await db.command({ ping: 1 });
      return send(res, 200, "application/json", JSON.stringify({ status: "healthy", database: "connected" }));
    }
    if (path === "/api/visits") {
      const record = await counters.findOne({ _id: "visits" });
      return send(res, 200, "application/json", JSON.stringify({ visits: record?.value ?? 0 }));
    }
    if (path !== "/") {
      return send(res, 404, "text/plain; charset=utf-8", "Not found");
    }
    const record = await counters.findOneAndUpdate(
      { _id: "visits" }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after" }
    );
    return send(res, 200, "text/html; charset=utf-8", home(record.value));
  } catch (error) {
    console.error("Request failed", error.name);
    return send(res, 503, "text/plain; charset=utf-8", "Database temporarily unavailable");
  }
});

async function start() {
  await client.connect();
  server.listen(port, "0.0.0.0", () => console.log("Visit Tracker listening on " + port));
}

function stop() {
  server.close(() => client.close());
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
start().catch(error => {
  console.error("Database startup failed", error.name);
  process.exitCode = 1;
  client.close();
});
