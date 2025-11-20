const express = require("express");
const admin = require("firebase-admin");
const cors = require("cors");

// Firebase সার্ভিস অ্যাকাউন্ট কী লোড করুন
const serviceAccount = require("./serviceAccountKey.json");

// Firebase Admin SDK চালু করুন
admin.initializeApp({  credential: admin.credential.cert(serviceAccount),
  databaseURL: "https://my-application-86c53-default-rtdb.firebaseio.com/", // আপনার ডেটাবেসের URL
});

const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// মূল API এন্ডপয়েন্ট
app.post("/broadcast", async (req, res) => {
  const { title, message } = req.body;

  if (!title || !message) {
    return res
      .status(400)
      .send({ error: "Request must include title and message." });
  }

  try {
    // ডেটাবেস থেকে সব ব্যবহারকারীর FCM টোকেন আনুন
    const db = admin.database();
    const usersRef = db.ref("/users");
    const snapshot = await usersRef.once("value");

    if (!snapshot.exists()) {
      return res.status(200).send({ message: "No users found to notify." });
    }

    const tokens = [];
    snapshot.forEach((childSnapshot) => {
      const user = childSnapshot.val();
      if (user && user.fcmToken) {
        tokens.push(user.fcmToken);
      }
    });

    if (tokens.length === 0) {
      return res.status(200).send({ message: "No valid FCM tokens found." });
    }

    // নোটিফিকেশনের payload (এখন message-এর মধ্যে থাকবে)
    const messagePayload = {
      notification: {
        title: title,
        body: message,
      },
      tokens: tokens, // টোকেনগুলো payload-এর মধ্যে দিতে হবে
    };

    // সব টোকেনে নোটিফিকেশন পাঠান (sendToDevice এর পরিবর্তে sendEachForMulticast ব্যবহার করুন)
    const response = await admin.messaging().sendEachForMulticast(messagePayload);

    console.log("Successfully sent message:", response.successCount, "messages");
    res.status(200).send({
      message: "Notification sent successfully.",
      successCount: response.successCount,
      failureCount: response.failureCount,
    });
  } catch (error) {
    console.error("Error sending notification:", error);
    res.status(500).send({ error: "Internal server error." });
  }
});

// সার্ভার চালু করুন
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
