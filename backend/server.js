
require('dotenv').config();

const app = require('./src/app');
const connectDB = require('./src/config/db');

const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET) {
    console.error('Missing JWT_SECRET environment variable');
    process.exit(1);
}

if (!process.env.MONGO_URI) {
    console.error('Missing MONGO_URI environment variable');
    process.exit(1);
}

const startServer = async () => {
    try {
        await connectDB();

        const server = app.listen(PORT, () => {
            console.log(`ERP Server running on port ${PORT}`);
        });

        process.on('SIGINT', () => {
            server.close(async () => {
                await require('mongoose').connection.close();
                console.log('Server and database connection closed');
                process.exit(0);
            });
        });

    } catch (error) {
        console.error('Server startup failed:', error.message);
        process.exit(1);
    }
};

startServer();
