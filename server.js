const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const fs = require('fs');
const cookieParser = require('cookie-parser');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// 使用cookie-parser中间件
app.use(cookieParser());

// 配置静态文件目录
app.use(express.static(path.join(__dirname, 'public')));

// 配置EJS模板引擎
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 解析POST请求
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// 配置文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// 初始化数据库
const db = new sqlite3.Database('./data/sports_meeting.db', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
    // 创建表结构
    db.run(`CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_name TEXT NOT NULL,
      event_time TEXT NOT NULL,
      event_location TEXT NOT NULL,
      athlete_name TEXT NOT NULL,
      athlete_class TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      score TEXT,
      photo_path TEXT,
      photographer TEXT,
      reminder_sent INTEGER DEFAULT 0
    )`, (err) => {
      if (err) {
        console.error('Error creating events table:', err.message);
      }
    });
    
    // 创建摄影师表（如果不存在）
    db.run(`CREATE TABLE IF NOT EXISTS photographers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      contact TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
      if (err) {
        console.error('Error creating photographers table:', err.message);
      }
    });
  }
});

// 路由定义
app.get('/', (req, res) => {
  db.all('SELECT * FROM events ORDER BY event_time', (err, rows) => {
    if (err) {
      res.status(500).send('Database error');
      return;
    }
    res.render('index', { events: rows });
  });
});

// 管理员登录页面
app.get('/admin', (req, res) => {
  res.render('login', { error: null });
});

app.post('/admin/login', (req, res) => {
  const { password } = req.body;
  if (password === '134231') {
    res.cookie('authenticated', 'true', { maxAge: 3600000 }); // 1小时有效期
    res.redirect('/admin/dashboard');
  } else {
    res.render('login', { error: '密码错误，请重试' });
  }
});

app.get('/admin/dashboard', (req, res) => {
  if (req.cookies.authenticated !== 'true') {
    res.redirect('/admin');
    return;
  }
  // 同时获取赛事和摄影师数据
  db.all('SELECT * FROM events ORDER BY event_time', (err, events) => {
    if (err) {
      res.status(500).send('Database error');
      return;
    }
    
    db.all('SELECT * FROM photographers ORDER BY id', (err, photographers) => {
      if (err) {
        res.status(500).send('Database error');
        return;
      }
      
      res.render('admin_dashboard', { events: events, photographers: photographers });
    });
  });
});

app.post('/admin/add-event', (req, res) => {
  if (req.cookies.authenticated !== 'true') {
    res.redirect('/admin');
    return;
  }
  const { eventName, eventTime, eventLocation, athleteName, athleteClass } = req.body;
  db.run(
    'INSERT INTO events (event_name, event_time, event_location, athlete_name, athlete_class) VALUES (?, ?, ?, ?, ?)',
    [eventName, eventTime, eventLocation, athleteName, athleteClass],
    (err) => {
      if (err) {
        res.status(500).send('Database error');
        return;
      }
      res.redirect('/admin/dashboard');
    }
  );
});

app.post('/admin/update-score/:id', (req, res) => {
  if (req.cookies.authenticated !== 'true') {
    res.redirect('/admin');
    return;
  }
  const { id } = req.params;
  const { score } = req.body;
  db.run(
    'UPDATE events SET score = ?, status = ? WHERE id = ?',
    [score, 'completed', id],
    (err) => {
      if (err) {
        res.status(500).send('Database error');
        return;
      }
      // 向所有连接的客户端发送更新
      db.get('SELECT * FROM events WHERE id = ?', [id], (err, event) => {
        if (!err && event) {
          io.emit('score_updated', event);
        }
      });
      res.redirect('/admin/dashboard');
    }
  );
});

app.post('/admin/assign-photographer/:id', (req, res) => {
  if (req.cookies.authenticated !== 'true') {
    res.redirect('/admin');
    return;
  }
  const { id } = req.params;
  const { photographer } = req.body;
  db.run(
    'UPDATE events SET photographer = ? WHERE id = ?',
    [photographer, id],
    (err) => {
      if (err) {
        res.status(500).send('Database error');
        return;
      }
      res.redirect('/admin/dashboard');
    }
  );
});

app.post('/admin/upload-photo/:id', upload.single('photo'), (req, res) => {
  if (req.cookies.authenticated !== 'true') {
    res.redirect('/admin');
    return;
  }
  const { id } = req.params;
  const photoPath = req.file ? req.file.filename : null;
  db.run(
    'UPDATE events SET photo_path = ? WHERE id = ?',
    [photoPath, id],
    (err) => {
      if (err) {
        res.status(500).send('Database error');
        return;
      }
      res.redirect('/admin/dashboard');
    }
  );
});

// 修改赛事信息
app.post('/admin/edit-event/:id', (req, res) => {
  if (req.cookies.authenticated !== 'true') {
    res.redirect('/admin');
    return;
  }
  const { id } = req.params;
  const { eventName, eventTime, eventLocation, athleteName, athleteClass } = req.body;
  db.run(
    'UPDATE events SET event_name = ?, event_time = ?, event_location = ?, athlete_name = ?, athlete_class = ? WHERE id = ?',
    [eventName, eventTime, eventLocation, athleteName, athleteClass, id],
    (err) => {
      if (err) {
        res.status(500).send('Database error');
        return;
      }
      res.redirect('/admin/dashboard');
    }
  );
});

// 删除赛事
app.get('/admin/delete-event/:id', (req, res) => {
  if (req.cookies.authenticated !== 'true') {
    res.redirect('/admin');
    return;
  }
  const { id } = req.params;
  db.run(
    'DELETE FROM events WHERE id = ?',
    [id],
    (err) => {
      if (err) {
        res.status(500).send('Database error');
        return;
      }
      res.redirect('/admin/dashboard');
    }
  );
});

// 摄影团队管理API

// 添加摄影师
app.post('/admin/add-photographer', (req, res) => {
  if (req.cookies.authenticated !== 'true') {
    res.redirect('/admin');
    return;
  }
  const { name, role, contact } = req.body;
  db.run(
    'INSERT INTO photographers (name, role, contact) VALUES (?, ?, ?)',
    [name, role, contact],
    (err) => {
      if (err) {
        res.status(500).send('Database error');
        return;
      }
      res.redirect('/admin/dashboard');
    }
  );
});

// 更新摄影师
app.post('/admin/update-photographer/:id', (req, res) => {
  if (req.cookies.authenticated !== 'true') {
    res.redirect('/admin');
    return;
  }
  const { id } = req.params;
  const { name, role, contact } = req.body;
  db.run(
    'UPDATE photographers SET name = ?, role = ?, contact = ? WHERE id = ?',
    [name, role, contact, id],
    (err) => {
      if (err) {
        res.status(500).send('Database error');
        return;
      }
      res.redirect('/admin/dashboard');
    }
  );
});

// 删除摄影师
app.get('/admin/delete-photographer/:id', (req, res) => {
  if (req.cookies.authenticated !== 'true') {
    res.redirect('/admin');
    return;
  }
  const { id } = req.params;
  db.run(
    'DELETE FROM photographers WHERE id = ?',
    [id],
    (err) => {
      if (err) {
        res.status(500).send('Database error');
        return;
      }
      res.redirect('/admin/dashboard');
    }
  );
});

app.get('/screens/dashboard', (req, res) => {
  res.render('screens/dashboard');
});

app.get('/api/events', (req, res) => {
  db.all('SELECT * FROM events ORDER BY event_time', (err, rows) => {
    if (err) {
      res.status(500).json({ error: 'Database error' });
      return;
    }
    res.json(rows);
  });
});

// 获取摄影师列表API
app.get('/api/photographers', (req, res) => {
  db.all('SELECT * FROM photographers ORDER BY id', (err, rows) => {
    if (err) {
      res.status(500).json({ error: 'Database error' });
      return;
    }
    res.json(rows);
  });
});

// 摄影师登录页面
app.get('/photographer', (req, res) => {
  res.render('photographer_login', { error: null });
});

// 摄影师登录处理（无密码验证，选择摄影师即可登录）
app.post('/photographer/login', (req, res) => {
  const { photographer } = req.body;
  
  // 只要选择了摄影师就允许登录
  if (photographer) {
    res.cookie('photographer', photographer, { maxAge: 3600000 }); // 1小时有效期
    res.redirect('/photographer/dashboard');
  } else {
    res.render('photographer_login', { error: '请选择摄影师' });
  }
});

// 摄影师控制面板
app.get('/photographer/dashboard', (req, res) => {
  const photographer = req.cookies.photographer;
  if (!photographer) {
    res.redirect('/photographer');
    return;
  }
  
  // 获取该摄影师负责的所有赛事
  db.all('SELECT * FROM events WHERE photographer = ? ORDER BY event_time', [photographer], (err, events) => {
    if (err) {
      res.status(500).send('Database error');
      return;
    }
    
    res.render('photographer_dashboard', { 
      photographer: photographer, 
      events: events 
    });
  });
});

// 摄影师登出
app.get('/photographer/logout', (req, res) => {
  res.clearCookie('photographer');
  res.redirect('/photographer');
});

// Socket.IO实时通信
io.on('connection', (socket) => {
  console.log('A user connected');
  
  // 发送当前所有事件
  db.all('SELECT * FROM events ORDER BY event_time', (err, rows) => {
    if (!err) {
      socket.emit('events_data', rows);
    }
  });
  
  // 处理获取所有事件的请求
  socket.on('get_all_events', () => {
    db.all('SELECT * FROM events ORDER BY event_time', (err, rows) => {
      if (!err) {
        socket.emit('events_data', rows);
        console.log('已发送最新赛事数据给客户端');
      } else {
        console.error('获取赛事数据失败:', err.message);
      }
    });
  });
  
  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

// 提醒系统 - 检查即将开始的赛事
function checkUpcomingEvents() {
  const now = new Date();
  const tenMinutesLater = new Date(now.getTime() + 10 * 60000); // 10分钟后
  
  db.all(
    "SELECT * FROM events WHERE event_time BETWEEN datetime('now') AND datetime(?) AND reminder_sent = 0",
    [tenMinutesLater.toISOString()],
    (err, rows) => {
      if (err) {
        console.error('Error checking upcoming events:', err.message);
        return;
      }
      
      rows.forEach(event => {
        // 发送提醒
        io.emit('event_reminder', event);
        
        // 更新提醒状态
        db.run('UPDATE events SET reminder_sent = 1 WHERE id = ?', [event.id]);
      });
    }
  );
}

// 每30秒检查一次即将开始的赛事
setInterval(checkUpcomingEvents, 30000);

// 设置服务器端口和主机
const PORT = process.env.PORT || 3002;
const HOST = '0.0.0.0'; // 绑定到所有网络接口，允许外网访问

// 启动服务器
server.listen(PORT, HOST, () => {
  console.log(`Server is running on http://${HOST}:${PORT}`);
  console.log('要从外网访问，请配置路由器端口转发并使用您的公网IP地址');
});