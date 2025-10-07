const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
dotenv.config();
const createToken = (userId) => {
    return jwt.sign({ userId }, "546dffhgdf-gdfgdf6g5df-gdfgsdfgsdd", {
        expiresIn: '7d'
    });
};

const verifyToken = (token) => {
    return jwt.verify(token, "546dffhgdf-gdfgdf6g5df-gdfgsdfgsdd");
};

const extractUserId = (token) => {
    const decoded = verifyToken(token);
    return decoded.userId;
};

const isTokenValid = (token) => {
    try {
        verifyToken(token);
        return true;
    } catch (error) {
        return false;
    }
};

module.exports = {
    createToken,
    verifyToken,
    extractUserId,
    isTokenValid
};

