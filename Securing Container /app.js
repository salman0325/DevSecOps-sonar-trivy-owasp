const express = require("express");
const app = express();

const PORT = 3000;

app.get("/", (req, res) => {
  res.send(`Container Security Demo - User ID: ${process.getuid()}`);
});

app.get("/health", (req, res) => {
  res.json({
    status: "UP",
    uid: process.getuid()
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Application running on port ${PORT}`);
  console.log(`User ID: ${process.getuid()}`);
});
