const express = require('express');
const fs = require('fs');
const path = require('path');
const TelegramBot = require('node-telegram-bot-api');
const { Client, GatewayIntentBits, Partials } = require('discord.js');

const app = express();
app.use(express.json());
app.use(express.static(__dirname));

const DB_FILE = path.join(__dirname, 'keys.json');
const PASSWORD = "rickmodz_admin_2024"; // CONTRASEÑA DE ADMIN

// --- CONFIGURACIÓN DE BOTS ---
const TELEGRAM_TOKEN = "9244136256:AAFWDNpZhoAbQYEGRxb4IsTVSmPRQYyXm5g"; 
const DISCORD_TOKEN = "MTU0NjYxNTQ5NjQxNjQyODE3Mg.G5E3e1.qo9jxk5unJ6LKv5IncVvrabR-TR3aA-vKV25Vs"; 

// Inicializar Base de Datos
function getDB() {
    if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, '{}');
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}
function saveDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// Generar key aleatoria
function generateRandomKey() {
    return "RICK-" + Math.random().toString(36).substring(2, 10).toUpperCase() + "-" + Math.random().toString(36).substring(2, 10).toUpperCase();
}

// --- 1. API PARA ADMIN ---
app.post('/api/generate', (req, res) => {
    const { password, days } = req.body;
    if (password !== PASSWORD) return res.status(401).json({ error: "Contraseña incorrecta" });
    const db = getDB();
    const newKey = generateRandomKey();
    db[newKey] = { hours: (days || 1) * 24, created: Date.now(), used: false };
    saveDB(db);
    res.json({ success: true, key: newKey });
});

// --- 2. API PÚBLICA WEB ---
app.post('/api/user-generate', (req, res) => {
    const db = getDB();
    const newKey = generateRandomKey();
    db[newKey] = { hours: 24, created: Date.now(), used: false };
    saveDB(db);
    res.json({ success: true, key: newKey });
});

// --- 3. API PARA VALIDAR EN ROBLOX ---
app.post('/api/validate', (req, res) => {
    const { key } = req.body;
    if (!key) return res.json({ valid: false, message: "No se envió key" });
    const db = getDB();
    const keyData = db[key];

    if (!keyData) return res.json({ valid: false, message: "Key no existe" });
    if (keyData.used) return res.json({ valid: false, message: "Key ya usada" });

    const timePassedMs = Date.now() - keyData.created;
    if (timePassedMs > (keyData.hours * 60 * 60 * 1000)) return res.json({ valid: false, message: "Key expirada" });

    res.json({ valid: true, message: "Key válida", hours: keyData.hours });
});

// --- 4. API PARA OFUSCAR LUA ---
app.post('/api/obfuscate', (req, res) => {
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: "No hay código" });
    let minified = code.replace(/--\[\[[\s\S]*?\]\]/g, '').replace(/--.*/g, '').replace(/\s+/g, ' ');
    let hexEncoded = "";
    for (let i = 0; i < minified.length; i++) hexEncoded += "\\" + minified.charCodeAt(i);
    const base64 = Buffer.from(`local a="${hexEncoded}" local b="" for i=1,#a do b=b..string.char(a:byte(i)) end loadstring(b)()`).toString('base64');
    res.json({ success: true, obfuscated: `loadstring(game:HttpGet("data:text/plain;base64,${base64}"))()` });
});

// --- 5. BOT DE TELEGRAM ---
if (TELEGRAM_TOKEN && TELEGRAM_TOKEN !== "TU_TOKEN_DE_TELEGRAM_AQUI") {
    const bot = new TelegramBot(TELEGRAM_TOKEN, { polling: true });
    bot.onText(/\/(getkey|key)/, (msg) => {
        const chatId = msg.chat.id;
        const db = getDB();
        const newKey = generateRandomKey();
        db[newKey] = { hours: 24, created: Date.now(), used: false };
        saveDB(db);
        bot.sendMessage(chatId, `¡Aquí tienes tu Key!\n\n\`${newKey}\`\n\nDurará 24 horas.`, { parse_mode: 'Markdown' });
    });
    console.log("Bot de Telegram encendido.");
}

// --- 6. BOT DE DISCORD ---
if (DISCORD_TOKEN && DISCORD_TOKEN !== "TU_TOKEN_DE_DISCORD_AQUI") {
    const discordClient = new Client({
        intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.DirectMessages],
        partials: [Partials.Channel]
    });

    discordClient.on('ready', () => {
        console.log(`Bot de Discord encendido como ${discordClient.user.tag}`);
    });

    discordClient.on('messageCreate', async (message) => {
        if (message.author.bot) return;
        
        // Detecta !getkey o /getkey
        if (message.content.toLowerCase() === '!getkey' || message.content.toLowerCase() === '/getkey') {
            const db = getDB();
            const newKey = generateRandomKey();
            db[newKey] = { hours: 24, created: Date.now(), used: false };
            saveDB(db);

            try {
                await message.author.send(`¡Aquí tienes tu Key para Rick Modz!\n\`\`\`${newKey}\`\`\`\nDurará 24 horas.`);
                message.reply("Te he enviado la Key por privado. Revisa tus DMs.");
            } catch (error) {
                message.reply("No pude enviarte un mensaje privado. Por favor, activa tus DMs en este servidor.");
            }
        }
    });

    discordClient.login(DISCORD_TOKEN);
}

// --- INICIAR SERVIDOR ---
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log("Servidor corriendo en el puerto " + PORT);
});
