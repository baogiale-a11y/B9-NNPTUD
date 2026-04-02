var express = require('express');
var router = express.Router();
const { checkLogin } = require("../utils/authHandler");
const { uploadImage } = require('../utils/uploadHandler');
const messageModel = require('../schemas/messages');
const mongoose = require('mongoose');

router.get('/', checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.user._id;
        let lastMessages = await messageModel.aggregate([
            {
                $match: {
                    $or: [
                        { from: currentUserId },
                        { to: currentUserId }
                    ]
                }
            },
            {
                $sort: { createdAt: -1 }
            },
            {
                $group: {
                    _id: {
                        $cond: [
                            { $gt: ["$from", "$to"] },
                            { user1: "$from", user2: "$to" },
                            { user1: "$to", user2: "$from" }
                        ]
                    },
                    message: { $first: "$$ROOT" }
                }
            },
            {
                $replaceRoot: { newRoot: "$message" }
            },
            {
                $sort: { createdAt: -1 }
            }
        ]);

        lastMessages = await messageModel.populate(lastMessages, { path: 'from to', select: 'username avatarUrl' });

        res.send(lastMessages);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

router.get('/:userID', checkLogin, async function (req, res, next) {
    try {
        let currentUserId = req.user._id;
        let targetUserId = req.params.userID;

        let messages = await messageModel.find({
            $or: [
                { from: currentUserId, to: targetUserId },
                { from: targetUserId, to: currentUserId }
            ]
        }).sort({ createdAt: 1 });

        res.send(messages);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

router.post('/', checkLogin, uploadImage.single('file'), async function (req, res, next) {
    try {
        let currentUserId = req.user._id;
        let { to, text } = req.body;

        let messageContent = {};
        if (req.file) {
            messageContent.type = 'file';
            messageContent.text = req.file.path;
        } else {
            messageContent.type = 'text';
            messageContent.text = text;
        }

        let newMessage = new messageModel({ from: currentUserId, to, messageContent });
        await newMessage.save();
        res.send(newMessage);
    } catch (error) {
        res.status(500).send({ message: error.message });
    }
});

module.exports = router;