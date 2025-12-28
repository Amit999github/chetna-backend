// scripts/addProfileStatusToOldUsers.js
import mongoose from "mongoose";
import User from "../models/userModel.js";

const MONGO_URI = "mongodb+srv://mansharp:mansharp@cluster0.kw90i8b.mongodb.net/myapp?retryWrites=true&w=majority&appName=Cluster0";

const run = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("MongoDB connected");

    const result = await User.updateMany(
      { profile_status: { $exists: false } }, // 👈 only old users
      { $set: { profile_status: "pending" } }
    );

    console.log("Updated users:", result.modifiedCount);
    process.exit();
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

run();
