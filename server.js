const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const TelegramBot = require("node-telegram-bot-api");
const path = require("path");
const fs = require("fs");
const fetch = require("node-fetch");

const TOKEN = "8775696856:AAHWh_chJyB48zlDMuxcq7bQkrMDC8EWB3U"; // заміни на свій токен

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

const soundsDir = path.join(__dirname, "public/sounds");
if (!fs.existsSync(soundsDir)) fs.mkdirSync(soundsDir);

const bot = new TelegramBot(TOKEN, { polling: true });

let soundEnabled = false;
let soundFile = null;

// Стан очікування завантаження звуку для кожного користувача
let pendingUpload = {};

// Клавіатура бота
const keyboard = {
  reply_markup: {
    keyboard: [
      ["Детонація"],
      ["Додати свій звук"],
      ["Вкл звук"],
      ["Викл звук"]
    ],
    resize_keyboard: true
  }
};

// Старт
bot.onText(/\/start/, (msg) => {
  bot.sendMessage(msg.chat.id, "Натисніть кнопку:", keyboard);
});

// Обробка повідомлень
bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;

  // Якщо користувач очікує завантаження звуку
  if (pendingUpload[chatId]) {
    if (msg.audio || msg.voice) {
      const fileId = msg.audio ? msg.audio.file_id : msg.voice.file_id;
      const fileLink = await bot.getFileLink(fileId);
      const ext = msg.audio ? path.extname(msg.audio.file_name || ".mp3") : ".ogg";
      const filePath = path.join(soundsDir, "custom_sound" + ext);

      const res = await fetch(fileLink);
      const buffer = await res.arrayBuffer();
      fs.writeFileSync(filePath, Buffer.from(buffer));

      soundFile = "/sounds/custom_sound" + ext;
      soundEnabled = false; // спочатку вимкнений
      pendingUpload[chatId] = false;
      bot.sendMessage(chatId, "Ваш звук додано успішно. Натисніть 'Вкл звук', щоб увімкнути його.");
    } else {
      bot.sendMessage(chatId, "Це не файл звуку. Спробуйте ще раз.");
    }
    return;
  }

  // Обробка кнопок
  if (text === "Детонація") {
    io.emit("detonate"); // вбудований звук
    if (soundEnabled && soundFile) io.emit("play-sound", soundFile); // кастомний звук
    bot.sendMessage(chatId, "Сигнал детонації надіслано");
  } else if (text === "Додати свій звук") {
    pendingUpload[chatId] = true;
    bot.sendMessage(chatId, "Відправте аудіофайл у відповідь на це повідомлення");
  } else if (text === "Вкл звук") {
    if (soundFile) {
      soundEnabled = true;
      bot.sendMessage(chatId, "Кастомний звук увімкнено");
    } else {
      bot.sendMessage(chatId, "Спочатку додайте свій звук через 'Додати свій звук'");
    }
  } else if (text === "Викл звук") {
    soundEnabled = false;
    bot.sendMessage(chatId, "Кастомний звук вимкнено");
  } else {
    bot.sendMessage(chatId, "Натисніть одну з кнопок на клавіатурі");
  }
});

// Socket.io
io.on("connection", (socket) => {
  console.log("Сайт підключено");
});

server.listen(3000, () => {
  console.log("Сервер запущено на http://localhost:3000");
});