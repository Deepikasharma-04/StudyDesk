const mongoose = require('mongoose');
let conn; // cached so serverless invocations reuse the connection
module.exports = () => conn || (conn = mongoose.connect(process.env.MONGO_URI).catch((e) => { conn = null; throw e; }));
