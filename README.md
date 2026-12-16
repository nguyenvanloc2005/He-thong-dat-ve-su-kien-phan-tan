# He-thong-dat-ve-su-kien-phan-tan

Hệ thống đặt vé sự kiện phân tán bằng .NET 10, ASP.NET Core Minimal API, RabbitMQ và SQLite.

## Kiến trúc

```text
Browser -> Frontend (Nginx) -> Ticket API -> SQLite
                     |
                     v
                  RabbitMQ -> Booking Worker -> SQLite
```

- Frontend là project web tách biệt trong thư mục `frontend/`.
- Ticket API cung cấp các endpoint REST tối thiểu.
- Booking Worker xử lý yêu cầu bất đồng bộ và cập nhật trạng thái.
- SQLite được chia sẻ qua Docker volume để API và worker dùng cùng dữ liệu.
- RabbitMQ dùng queue `booking.requests` với message persistent.
- Giao diện web responsive cho phép tìm kiếm sự kiện, đặt vé và tra cứu trạng thái vé theo người dùng.

## API

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/events` | Danh sách sự kiện |
| GET | `/events/{id}` | Chi tiết sự kiện |
| POST | `/bookings` | Tạo yêu cầu đặt vé |
| GET | `/bookings/{id}` | Trạng thái booking |
| GET | `/users/{userId}/bookings` | Danh sách vé của người dùng |

Ví dụ tạo booking:

```json
{
  "eventId": "11111111-1111-1111-1111-111111111111",
  "userId": "user01",
  "quantity": 2
}
```

## Chạy bằng Docker Compose

Yêu cầu: Docker Desktop.

```powershell
docker compose up --build
```

- Web UI/API: http://localhost:8080
- Swagger: http://localhost:8080/swagger
- RabbitMQ management: http://localhost:15672 (`guest` / `guest`)

Dừng hệ thống:

```powershell
docker compose down
```

Xóa cả dữ liệu SQLite:

```powershell
docker compose down -v
```

## Chạy local

Yêu cầu .NET 10 SDK, Node.js/npm và RabbitMQ trên `localhost:5672`. Có thể khởi động riêng RabbitMQ bằng Docker:

```powershell
docker compose up -d rabbitmq
```

Chạy các lệnh sau từ thư mục gốc `He-thong-dat-ve-su-kien-phan-tan`.
Ở cấu hình Development, API và worker cùng sử dụng `backend/tickets.db`.

Terminal 1 - API:

```powershell
dotnet run --project backend/TicketApi/TicketApi.csproj
```

API và Swagger: `http://127.0.0.1:5080` và `http://127.0.0.1:5080/swagger`.

Terminal 2 - worker:

```powershell
dotnet run --project backend/BookingWorker/BookingWorker.csproj
```

Terminal 3 - giao diện:

```powershell
cd frontend
npm install
npm run dev
```

Frontend chạy tại `http://127.0.0.1:5173` và proxy API đến `http://127.0.0.1:5080`.

## Kiểm thử nhanh bằng PowerShell

Khi API đang chạy, kiểm tra dữ liệu sự kiện mẫu:

```powershell
$baseUrl = "http://127.0.0.1:5080"
$events = Invoke-RestMethod "$baseUrl/events"
$events | Format-Table id, name, availableTickets
```

Tạo booking và đợi worker xử lý bất đồng bộ:

```powershell
$payload = @{
  eventId = "11111111-1111-1111-1111-111111111111"
  userId = "demo-user"
  quantity = 2
} | ConvertTo-Json

$booking = Invoke-RestMethod "$baseUrl/bookings" -Method Post `
  -ContentType "application/json" -Body $payload
$bookingId = $booking.id

do {
  Start-Sleep -Seconds 1
  $result = Invoke-RestMethod "$baseUrl/bookings/$bookingId"
} while ($result.status -eq "Pending")

$result | Format-List id, userId, quantity, status, rejectionReason
Invoke-RestMethod "$baseUrl/users/demo-user/bookings" | Format-Table id, status
```

`Confirmed` nghĩa là vé đã được trừ khỏi số lượng còn lại; `Rejected` kèm lý do nếu không đủ vé. Khi RabbitMQ không khả dụng, API trả `503` thay vì nhận một booking `Pending` không thể xử lý.

## Build kiểm tra

Chạy từ thư mục gốc repository:

```powershell
dotnet build backend/EventTicketing.slnx
```

Build giao diện (cần Node.js/npm):

```powershell
Set-Location frontend
npm ci
npm run build
```

Để chạy toàn hệ thống trong container, khởi động Docker Desktop trước rồi chạy `docker compose up --build` như phần trên. Dữ liệu SQLite được lưu trong Docker volume `ticket-data`.
