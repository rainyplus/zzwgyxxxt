# 云虚拟主机（VPS）部署指南

本文档将详细说明如何在云虚拟主机（Virtual Private Server，简称VPS）上部署运动会管理系统。

## 一、云虚拟主机与云服务器的区别

云虚拟主机（VPS）与云服务器有一些区别，主要体现在：
- 权限限制：VPS可能有一定的权限限制，部分操作可能需要通过控制面板完成
- 环境预装：许多VPS已经预装了Web服务器环境（如LAMP/WAMP）
- 端口限制：部分VPS可能限制使用非标准端口（如80、443以外的端口）
- 文件系统：通常有固定的网站根目录，如`wwwroot`、`public_html`等

## 二、部署前的准备

1. **获取VPS访问信息**
   - 登录凭证（用户名和密码）
   - 主机IP地址或域名
   - SSH端口（默认为22，部分VPS可能修改为其他端口）
   - 控制面板访问地址（如cPanel、Plesk等）

2. **确认VPS环境**
   - 操作系统类型（通常是Linux，如Ubuntu、CentOS等）
   - 是否预装Node.js环境
   - 预装的Web服务器（Apache、Nginx等）

3. **本地准备工作**
   - 备份项目代码和数据
   - 确保本地安装了FTP客户端（如FileZilla）用于文件上传
   - 确保本地安装了SSH客户端（如PuTTY、Xshell）用于远程连接

## 三、部署步骤详解

### 1. 连接到VPS

**使用SSH连接**：
```bash
# Windows用户可以使用PuTTY或PowerShell
ssh username@<您的VPS IP地址> -p <SSH端口号>

# Linux/Mac用户直接在终端中执行
ssh username@<您的VPS IP地址> -p <SSH端口号>
```

**使用控制面板**：
- 访问VPS提供商提供的控制面板（如cPanel、Plesk等）
- 使用提供的用户名和密码登录

### 2. 安装Node.js环境（如未预装）

**Ubuntu系统**：
```bash
# 更新系统包
sudo apt update && sudo apt upgrade -y

# 安装Node.js (推荐使用16.x或更高版本)
curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
sudo apt install -y nodejs

# 验证安装
node -v
npm -v
```

**CentOS系统**：
```bash
# 安装Node.js
curl -sL https://rpm.nodesource.com/setup_16.x | sudo bash -
sudo yum install -y nodejs

# 验证安装
node -v
npm -v
```

### 3. 安装SQLite（如未预装）

```bash
# Ubuntu系统
sudo apt install -y sqlite3

# CentOS系统
sudo yum install -y sqlite3
```

### 4. 上传项目文件

**方法一：使用FTP客户端**
1. 打开FileZilla等FTP客户端
2. 输入VPS的IP地址、用户名、密码和FTP端口（通常是21）
3. 连接后，将本地项目文件上传到VPS的网站目录（如`/home/username/wwwroot`、`/var/www/html`等）

**方法二：使用Git（如果VPS支持）**
```bash
# 安装Git（如果未安装）
sudo apt install -y git  # Ubuntu
# 或
sudo yum install -y git  # CentOS

# 进入网站目录
cd /home/username/wwwroot  # 根据您的实际目录调整

# 克隆项目代码
git clone <您的项目仓库地址> .
```

### 5. 安装项目依赖

```bash
# 进入项目目录
cd /home/username/wwwroot/sports_meeting  # 根据实际目录调整

# 安装npm依赖
npm install

# 注意：项目没有配置start脚本，不能直接使用npm start命令
# 主要入口文件是server.js
```

### 6. 配置数据库

```bash
# 确保data目录存在
mkdir -p data

# 运行初始化脚本
node data/init_db.js

# 或者手动创建数据库文件
touch data/sports_meeting.db
```

### 7. 配置端口和防火墙

**查看VPS提供商的安全组/防火墙设置**：
- 登录VPS控制面板
- 找到安全组或防火墙设置
- 确保3002端口已开放（或您在server.js中修改的端口）

**配置VPS本地防火墙**：
```bash
# Ubuntu系统
sudo ufw allow 3002/tcp
sudo ufw reload

# CentOS系统
sudo firewall-cmd --zone=public --add-port=3002/tcp --permanent
sudo firewall-cmd --reload
```

### 8. 使用PM2管理Node.js进程

```bash
# 安装PM2
npm install -g pm2

# 进入项目目录
cd /home/username/wwwroot/sports_meeting  # 根据实际目录调整

# 使用PM2启动应用
pm2 start server.js --name sports-meeting

# 设置PM2开机自启
pm2 startup
# 根据提示执行相应的命令

# 保存当前进程列表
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

### 9. 配置Web服务器反向代理（推荐）

如果您的VPS已经预装了Nginx或Apache，可以配置反向代理，使用80/443端口访问应用。

**Nginx配置**：
1. 登录VPS控制面板，找到Nginx配置项
2. 或通过SSH编辑Nginx配置文件：
```bash
# 编辑配置文件
sudo nano /etc/nginx/sites-available/sports_meeting

# 添加以下配置
server {
    listen 80;
    server_name <您的域名>;  # 替换为您的域名

    location / {
        proxy_pass http://localhost:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

# 创建符号链接
ln -s /etc/nginx/sites-available/sports_meeting /etc/nginx/sites-enabled/

# 检查配置并重启Nginx
sudo nginx -t
sudo systemctl restart nginx
```

**Apache配置**：
```bash
# 启用代理模块
sudo a2enmod proxy proxy_http proxy_wstunnel

# 创建配置文件
sudo nano /etc/apache2/sites-available/sports_meeting.conf

# 添加以下配置
<VirtualHost *:80>
    ServerName <您的域名>  # 替换为您的域名
    
    ProxyPass / http://localhost:3002/
    ProxyPassReverse / http://localhost:3002/
    
    RewriteEngine on
    RewriteCond %{HTTP:UPGRADE} websocket [NC]
    RewriteCond %{HTTP:CONNECTION} upgrade [NC]
    RewriteRule ^/?(.*) "ws://localhost:3002/$1" [P,L]
</VirtualHost>

# 启用站点并重启Apache
sudo a2ensite sports_meeting.conf
sudo systemctl restart apache2
```

### 10. 配置HTTPS（推荐）

通过VPS控制面板或使用Certbot配置HTTPS：

```bash
# 安装Certbot
# Ubuntu
sudo apt install -y certbot python3-certbot-nginx
# 或 CentOS
sudo yum install -y certbot python3-certbot-nginx

# 获取SSL证书（Nginx）
sudo certbot --nginx -d <您的域名>

# 或 Apache
sudo certbot --apache -d <您的域名>

# 设置自动续期
sudo certbot renew --dry-run
```

### 11. 访问应用

完成以上配置后，您可以通过以下方式访问应用：
- 如果配置了域名：`http://<您的域名>` 或 `https://<您的域名>`
- 如果未配置域名：`http://<您的VPS IP地址>:3002`

## 四、VPS部署常见问题及解决方案

1. **权限问题**：
   - 现象：无法创建文件或启动服务
   - 解决：使用sudo命令提升权限，或联系VPS提供商调整用户权限

2. **端口被占用**：
   - 现象：启动时提示端口已被占用
   - 解决：修改server.js中的端口配置，或关闭占用端口的其他服务

3. **数据库连接错误**：
   - 现象：应用无法连接到数据库
   - 解决：检查数据库文件权限和路径是否正确，确保SQLite已正确安装

4. **反向代理配置问题**：
   - 现象：通过域名无法访问应用
   - 解决：检查Web服务器配置是否正确，确保反向代理设置正确指向Node.js应用的端口

5. **PM2自启动失败**：
   - 现象：VPS重启后应用没有自动启动
   - 解决：重新执行`pm2 startup`命令，确保按照提示正确配置

## 五、VPS管理和维护建议

1. **定期备份**：
   - 定期备份数据库文件和项目代码
   - 利用VPS提供商的快照功能进行系统备份

2. **系统更新**：
   - 定期更新系统包和依赖
   - 保持Node.js和npm为最新稳定版本

3. **安全加固**：
   - 更改默认SSH端口
   - 禁用root远程登录
   - 设置复杂密码或使用SSH密钥登录
   - 定期检查系统日志和安全事件

4. **性能监控**：
   - 使用VPS控制面板的监控功能
   - 或安装第三方监控工具（如PM2的监控功能）

## 六、常见控制面板操作指南

### cPanel
1. **文件管理**：通过"文件管理器"上传和管理项目文件
2. **数据库管理**：通过"MySQL® 数据库"创建和管理数据库
3. **应用管理**：通过"软件"部分安装Node.js和其他必要组件
4. **域名管理**：通过"域名"部分配置域名和SSL证书

### Plesk
1. **文件管理**：通过"文件"部分上传和管理项目文件
2. **数据库管理**：通过"数据库"部分创建和管理数据库
3. **应用管理**：通过"应用程序"部分安装Node.js和其他必要组件
4. **域名管理**：通过"域名"部分配置域名和SSL证书

## 七、联系支持

如果您在部署过程中遇到问题，可以：
1. 查阅VPS提供商的官方文档
2. 联系VPS提供商的技术支持
3. 寻求专业的技术人员帮助

通过以上步骤，您应该能够成功在云虚拟主机上部署运动会管理系统，并通过互联网访问它。