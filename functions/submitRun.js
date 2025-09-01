const admin = require("firebase-admin");

if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();

exports.handler = async (event) => {
  try {
    const data = JSON.parse(event.body);
    const { text, keystrokes } = data;

    // Compute WPM
    const duration = (keystrokes[keystrokes.length - 1] - keystrokes[0]) / 60000;
    const words = text.split(" ").length;
    const wpm = Math.round(words / duration);

    // Cheat detection: reject >350WPM
    if (wpm > 350) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Possible cheating detected" }),
      };
    }

    // Save to Firestore
    await db.collection("scores").add({
      user: "Anonymous",
      wpm,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {
      statusCode: 200,
      body: JSON.stringify({ wpm }),
    };
  } catch (err) {
    return { statusCode: 500, body: err.toString() };
  }
};
