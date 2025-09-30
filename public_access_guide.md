# 运动会管理系统外网访问指南

本文档将详细说明如何使运动会管理系统能够从外部网络访问。

## 一、已完成的配置

1. 服务器已修改为绑定到所有网络接口：
   ```javascript
   const HOST = '0.0.0.0'; // 绑定到所有网络接口
   server.listen(PORT, HOST, () => {
     console.log(`Server is running on http://${HOST}:${PORT}`);
   });
   ```

2. 服务器端口：`3002`（可在server.js中修改）

## 二、实现外网访问的方法

根据您的网络环境，有以下几种方法可以实现外网访问：

### 方法一：使用内网穿透工具（适合临时演示）

**推荐工具：ngrok**

1. 访问 [ngrok官网](https://ngrok.com/) 注册账号并下载客户端

2. 安装并配置ngrok：
   ```bash
   # 安装完成后，首先添加您的身份验证令牌
   ngrok config add-authtoken <您的认证令牌>
   
   # 启动ngrok并转发到本地3002端口
   ngrok http 3002
   ```

3. ngrok会生成一个临时的外网URL，如：`https://xxxx-xx-xx-xx-xx.ngrok-free.app`

4. 使用这个URL即可从任何地方访问您的应用

**注意**：免费版ngrok会定期更换URL，适合临时演示使用。

### 方法二：路由器端口转发（适合家庭/办公室网络）

如果您的电脑连接到路由器，可以通过配置端口转发来实现外网访问：

1. 查看您电脑在局域网中的IP地址（通常是192.168.x.x或10.0.x.x格式）
   - Windows：打开命令提示符，输入 `ipconfig`
   - macOS/Linux：打开终端，输入 `ifconfig` 或 `ip addr`

2. 登录您的路由器管理界面（通常是http://192.168.1.1或http://192.168.0.1）

3. 找到"端口转发"或"虚拟服务器"设置

4. 添加一条转发规则：
   - 外部端口：可以选择一个未被占用的端口（如80, 8080, 3002等）
   - 内部IP：输入您电脑的局域网IP地址
   - 内部端口：3002
   - 协议：TCP

5. 保存设置

6. 查看您的公网IP地址（可以通过访问 https://ipinfo.io/ip 查看）

7. 从外部网络使用 `http://<您的公网IP>:<外部端口>` 访问应用

**注意**：
- 大多数家庭宽带的公网IP是动态的，可能会定期变化
- 某些ISP可能会屏蔽常用端口（如80），此时可以选择其他端口

### 方法三：部署到云服务器（推荐用于长期稳定运行）

#### 详细步骤：

**1. 购买云服务器**
- 选择主流云服务提供商（阿里云、腾讯云、AWS、Azure等）
- 选择合适的服务器配置（建议至少1核2G内存，操作系统选择Ubuntu 20.04或CentOS 7/8）
- 购买完成后，获取服务器的公网IP地址和登录凭证

**2. 连接云服务器**
使用SSH工具连接到您的云服务器：
```bash
# Windows用户可以使用PuTTY或PowerShell
ssh root@<您的服务器公网IP>

# Linux/Mac用户直接在终端中执行
ssh root@<您的服务器公网IP>
```

**3. 安装Node.js环境**
以Ubuntu系统为例：
```bash
# 更新系统包
apt update && apt upgrade -y

# 安装Node.js (推荐使用16.x或更高版本)
curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
apt install -y nodejs

# 验证安装
node -v
npm -v
```

**4. 安装Git和SQLite**
```bash
apt install -y git sqlite3
```

**5. 克隆项目代码**
```bash
# 创建项目目录
mkdir -p /var/www/sports_meeting
cd /var/www/sports_meeting

# 克隆项目代码（如果项目在Git仓库中）
git clone <您的项目仓库地址> .

# 或者上传本地项目文件
# 可以使用WinSCP、FileZilla等工具上传本地项目文件到服务器
```

**6. 安装项目依赖**
```bash
# 进入项目目录
cd /var/www/sports_meeting

# 安装npm依赖
npm install

# 注意：查看package.json，项目没有配置start脚本，因此不能直接使用npm start命令
# 主要入口文件是server.js
```

**7. 配置数据库**
```bash
# 确保data目录存在
mkdir -p data

# 如果有初始化脚本，运行它
sudo node data/init_db.js

# 或者手动创建数据库文件
touch data/sports_meeting.db
```

**8. 配置安全组和防火墙**
- 在云服务商控制台中，配置安全组规则，允许外部访问3002端口
- 同时配置服务器本地防火墙：
```bash
# Ubuntu系统
ufw allow 3002/tcp
ufw reload

# CentOS系统
systemctl start firewalld
systemctl enable firewalld
firewall-cmd --zone=public --add-port=3002/tcp --permanent
firewall-cmd --reload
```

**9. 使用PM2管理Node.js进程（推荐）**
PM2可以确保应用程序在后台持续运行，并在服务器重启后自动启动。
```bash
# 安装PM2
npm install -g pm2

# 确保项目依赖已安装
cd /var/www/sports_meeting
npm install
npm run build  # 如果有构建脚本

# 直接用PM2启动应用（推荐方式）
pm2 start server.js --name sports-meeting

# 设置PM2开机自启（在Linux系统上）
pm2 startup systemd  # 执行后会显示设置命令
# 根据提示执行相应的命令，类似：
# sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u root --hp /root

# 保存当前进程列表，确保开机时自动启动
pm2 save

# PM2常用命令
# 查看应用列表
pm2 list

# 停止应用
pm2 stop sports-meeting

# 重启应用
pm2 restart sports-meeting

# 查看应用日志
pm2 logs sports-meeting
```

**10. 访问应用**
现在，您可以通过云服务器的公网IP访问应用：
```
http://<您的服务器公网IP>:3002
```

#### 额外的优化建议：

**配置Nginx作为反向代理**
使用Nginx可以优化访问性能，并支持域名绑定和HTTPS：
```bash
# 安装Nginx
apt install -y nginx

# 创建Nginx配置文件
nano /etc/nginx/sites-available/sports_meeting

# 添加以下配置（替换为您的域名或IP）
server {
    listen 80;
    server_name <您的域名或公网IP>;

    location / {
        proxy_pass http://localhost:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

# 创建符号链接并重启Nginx
ln -s /etc/nginx/sites-available/sports_meeting /etc/nginx/sites-enabled/
nginx -t  # 检查配置是否正确
systemctl restart nginx

# 允许HTTP流量通过防火墙
ufw allow 'Nginx Full'
```

**配置HTTPS（推荐）**
使用Let's Encrypt免费获取SSL证书：
```bash
# 安装Certbot
apt install -y certbot python3-certbot-nginx

# 获取SSL证书
certbot --nginx -d <您的域名>

# 设置自动续期
certbot renew --dry-run
```

## 三、安全性提示

1. 建议在生产环境中配置HTTPS加密连接
2. 如果使用云服务器，请确保遵循最佳安全实践
3. 定期更新应用程序和依赖包以修复安全漏洞
4. 考虑添加额外的访问控制机制

## 四、常见问题排查

1. 无法从外部访问：
   - 检查服务器是否已启动：`node server.js`
   - 确认防火墙设置已允许3002端口的入站连接
   - 验证端口转发配置是否正确
   - 检查公网IP地址是否有变化

2. Socket.IO连接问题：
   - 确保客户端和服务器使用相同的协议（http/https）
   - 如果使用代理或负载均衡器，确保WebSocket连接已正确配置

## 五、其他说明

- 本指南提供的方法可能需要根据您的具体网络环境进行调整
- 如果您的网络环境有特殊限制（如企业防火墙），可能需要联系网络管理员获取帮助
- 如需更详细的配置或遇到问题，请参考相关服务的官方文档或寻求专业技术支持