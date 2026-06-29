import mongoose from "mongoose";

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGODB_URI);
        console.log(`[Database] Connected to Mongoose Instance: ${conn.connection.host}`);
    } catch (error) {
        console.error(`[Database] Mongoose Connection Failure: ${error.message}`);
        console.log("Retrying database connection in 5 seconds...");
        setTimeout(connectDB, 5000);
    }
};

export default connectDB;
