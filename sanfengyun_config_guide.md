# 三丰云虚拟主机配置指南

根据您提供的三丰云虚拟主机信息，以下是详细的配置步骤和注意事项：

## 1. 环境兼容性注意事项

**重要提示：** 从您提供的截图可以看到，您的三丰云虚拟主机运行环境是 `App/Php`，而我们的项目是 **Node.js** 应用。这可能会导致兼容性问题。

- 标准的PHP虚拟主机通常不支持Node.js应用的直接部署
- 您需要确认三丰云是否提供Node.js运行环境，或考虑以下解决方案

## 2. 可能的解决方案

### 方案1：切换到Node.js环境（推荐）

联系三丰云客服，询问是否可以将您的虚拟主机切换到Node.js运行环境。大多数云服务商都提供Node.js环境选项。

### 方案2：使用支持Node.js的虚拟主机产品

如果当前虚拟主机无法切换环境，可以考虑三丰云的其他支持Node.js的产品，如VPS或Node.js专用虚拟主机。

## 3. 假设您已获得Node.js环境后的配置步骤

### 3.1 项目修改

1. **修改服务器监听配置**（server.js，当前已正确配置）：
   ```javascript
   const PORT = process.env.PORT || 3002;
   const HOST = '0.0.0.0'; // 已配置为允许外网访问
   ```

2. **创建启动脚本**：由于package.json中没有配置start脚本，您需要手动创建启动命令
   
3. **调整数据库路径**：确保SQLite数据库路径正确，当前配置为：
   ```javascript
   const db = new sqlite3.Database('./data/sports_meeting.db', (err) => {
     // ...
   });
   ```

### 3.2 上传项目文件

使用三丰云提供的FTP信息上传项目文件：
- FTP账号：`bpt62490`
- FTP地址：`177.80.81.105`
- 上传整个项目目录到虚拟主机的根目录或指定的网站目录

### 3.3 安装依赖

通过SSH或控制面板提供的终端，进入项目目录执行：
```bash
npm install

# 如果sqlite3安装失败，可以尝试：
npm install sqlite3@5.1.7 --build-from-source

# 如果仍然有问题，尝试指定sqlite路径：
npm install sqlite3@5.1.7 --build-from-source --sqlite=/usr/local
```

### 3.4 启动应用

使用PM2来管理Node.js进程（推荐）：
```bash
# 安装PM2
npm install pm2 -g

# 启动应用
pm install
pm install pm2 -g
pm install sqlite3@5.1.7 --build-from-source

# 启动应用
node server.js

# 或者使用PM2（推荐）
pm2 start server.js --name sports-meeting

# 设置开机自启
pm2 startup
pm2 save

# PM2常用命令
pm2 list          # 查看所有进程
pm2 stop sports-meeting  # 停止应用
pm2 restart sports-meeting  # 重启应用
pm2 logs sports-meeting    # 查看日志
```

### 3.5 配置Web服务器（如Nginx）

如果三丰云虚拟主机提供了Nginx或Apache，您需要配置反向代理指向Node.js应用：

Nginx配置示例：
```nginx
server {
    listen 80;
    server_name your-domain.com;  # 替换为您的域名或IP
    
    location / {
        proxy_pass http://localhost:3002;  # 指向Node.js应用运行的端口
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## 4. 访问应用

应用部署成功后，您可以通过以下方式访问：
- 通过您的域名：http://bpt62490.123456s.com (从截图中看到的域名)
- 通过IP地址：http://177.80.81.105:3002

## 5. 数据库配置

项目使用SQLite数据库，数据库文件位于 `./data/sports_meeting.db`。
确保此文件已正确上传，并且Node.js进程对其有读写权限。

## 6. 常见问题及解决方案

### 6.1 端口占用问题
- 如果端口3002被占用，可以修改server.js中的PORT变量
- 检查三丰云虚拟主机允许使用的端口范围

### 6.2 SQLite数据库权限问题
- 确保Node.js进程对data目录有读写权限
- 可以尝试运行 `chmod +rwx data/` 来设置权限

### 6.3 依赖安装失败
- 使用 `npm install --verbose` 查看详细错误信息
- 对于sqlite3安装问题，可以尝试不同的安装命令变体

## 7. 重要提示

1. **环境兼容性**：再次强调，您当前的虚拟主机环境是PHP，可能无法直接运行Node.js应用
2. **联系客服**：建议联系三丰云客服，询问如何切换到Node.js环境或获取支持Node.js的产品
3. **替代方案**：如果无法使用Node.js环境，您可能需要考虑其他支持Node.js的云服务提供商

## 8. 其他参考

- 三丰云官方文档：https://www.sanfengyun.com
- Node.js官方文档：https://nodejs.org/en/docs
- PM2文档：https://pm2.keymetrics.io/docs/usage/quick-start/

希望这些信息对您有所帮助！如果您在配置过程中遇到问题，建议联系三丰云的技术支持获取更具体的帮助。