using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using RabbitMQ.Client;
using Shared;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<TicketDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("TicketDatabase")
        ?? "Data Source=/data/tickets.db"));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<TicketDbContext>();
    db.Database.EnsureCreated();

    if (!await db.Events.AnyAsync())
    {
        db.Events.AddRange(
            new EventItem
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111111111"),
                Name = "BLACKPINK 20th Anniversary Media Exhibition",
                Description = "Trải nghiệm không gian triển lãm âm nhạc đặc biệt dành cho cộng đồng BLACKPINK tại TP. Hồ Chí Minh.",
                StartsAt = DateTime.UtcNow.AddDays(30),
                Capacity = 500,
                AvailableTickets = 500
            },
            new EventItem
            {
                Id = Guid.Parse("22222222-2222-2222-2222-222222222222"),
                Name = "Coldplay 10th Anniversary Media Exhibition",
                Description = "Không gian triển lãm và trải nghiệm âm nhạc lấy cảm hứng từ hành trình 10 năm của Coldplay.",
                StartsAt = DateTime.UtcNow.AddDays(15),
                Capacity = 200,
                AvailableTickets = 200
            },
            new EventItem
            {
                Id = Guid.Parse("33333333-3333-3333-3333-333333333333"),
                Name = "BTS 10th Anniversary Media Exhibition",
                Description = "Hành trình nhìn lại 10 năm kỷ niệm BTS qua không gian triển lãm, hình ảnh và trải nghiệm tương tác.",
                StartsAt = DateTime.UtcNow.AddDays(45),
                Capacity = 300,
                AvailableTickets = 300
            },
            new EventItem
            {
                Id = Guid.Parse("44444444-4444-4444-4444-444444444444"),
                Name = "Fan Meeting Hội Làng Haha",
                Description = "Fan meeting Hội Làng Haha tại TP. Hồ Chí Minh với chủ đề gặp gỡ, trò chuyện và trải nghiệm bữa tiệc ẩm thực.",
                StartsAt = new DateTime(2027, 1, 9, 19, 0, 0, DateTimeKind.Utc),
                Capacity = 400,
                AvailableTickets = 400
            },
            new EventItem
            {
                Id = Guid.Parse("55555555-5555-5555-5555-555555555555"),
                Name = "Y-Fest Concert",
                Description = "Y-Fest Concert tại Quảng trường Ngọ Môn, Đại Nội Huế.",
                StartsAt = new DateTime(2027, 1, 5, 19, 30, 0, DateTimeKind.Utc),
                Capacity = 1000,
                AvailableTickets = 1000
            });
        await db.SaveChangesAsync();
    }
    else
    {
        var exhibitionEvents = new[]
        {
            new
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111111111"),
                Name = "BLACKPINK 20th Anniversary Media Exhibition",
                Description = "Trải nghiệm không gian triển lãm âm nhạc đặc biệt dành cho cộng đồng BLACKPINK tại TP. Hồ Chí Minh.",
                Days = 30,
                Capacity = 500
            },
            new
            {
                Id = Guid.Parse("22222222-2222-2222-2222-222222222222"),
                Name = "Coldplay 10th Anniversary Media Exhibition",
                Description = "Không gian triển lãm và trải nghiệm âm nhạc lấy cảm hứng từ hành trình 10 năm của Coldplay.",
                Days = 15,
                Capacity = 200
            },
            new
            {
                Id = Guid.Parse("33333333-3333-3333-3333-333333333333"),
                Name = "BTS 10th Anniversary Media Exhibition",
                Description = "Hành trình nhìn lại 10 năm kỷ niệm BTS qua không gian triển lãm, hình ảnh và trải nghiệm tương tác.",
                Days = 45,
                Capacity = 300
            },
            new
            {
                Id = Guid.Parse("44444444-4444-4444-4444-444444444444"),
                Name = "Fan Meeting Hội Làng Haha",
                Description = "Fan meeting Hội Làng Haha tại TP. Hồ Chí Minh với chủ đề gặp gỡ, trò chuyện và trải nghiệm bữa tiệc ẩm thực.",
                Days = 60,
                Capacity = 400
            },
            new
            {
                Id = Guid.Parse("55555555-5555-5555-5555-555555555555"),
                Name = "Y-Fest Concert",
                Description = "Y-Fest Concert tại Quảng trường Ngọ Môn, Đại Nội Huế.",
                Days = 6,
                Capacity = 1000
            }
        };

        foreach (var exhibition in exhibitionEvents)
        {
            var existing = await db.Events.FindAsync(exhibition.Id);
            if (existing is null)
            {
                db.Events.Add(new EventItem
                {
                    Id = exhibition.Id,
                    Name = exhibition.Name,
                    Description = exhibition.Description,
                    StartsAt = exhibition.Id == Guid.Parse("44444444-4444-4444-4444-444444444444")
                        ? new DateTime(2027, 1, 9, 19, 0, 0, DateTimeKind.Utc)
                        : exhibition.Id == Guid.Parse("55555555-5555-5555-5555-555555555555")
                            ? new DateTime(2027, 1, 5, 19, 30, 0, DateTimeKind.Utc)
                            : DateTime.UtcNow.AddDays(exhibition.Days),
                    Capacity = exhibition.Capacity,
                    AvailableTickets = exhibition.Capacity
                });
            }
            else
            {
                existing.Name = exhibition.Name;
                existing.Description = exhibition.Description;
                if (existing.Id == Guid.Parse("44444444-4444-4444-4444-444444444444"))
                {
                    existing.StartsAt = new DateTime(2027, 1, 9, 19, 0, 0, DateTimeKind.Utc);
                }
                else if (existing.Id == Guid.Parse("55555555-5555-5555-5555-555555555555"))
                {
                    existing.StartsAt = new DateTime(2027, 1, 5, 19, 30, 0, DateTimeKind.Utc);
                }
            }
        }
        await db.SaveChangesAsync();
    }
}

app.UseSwagger();
app.UseSwaggerUI();

app.MapGet("/health", () => Results.Ok(new
{
    status = "healthy",
    service = "ticket-api",
    timestamp = DateTime.UtcNow
}));

app.MapGet("/events", async (TicketDbContext db) =>
    Results.Ok(await db.Events.AsNoTracking().OrderBy(e => e.StartsAt).ToListAsync()));

app.MapGet("/events/{id:guid}", async (Guid id, TicketDbContext db) =>
    await db.Events.AsNoTracking().FirstOrDefaultAsync(e => e.Id == id)
        is { } eventItem
        ? Results.Ok(eventItem)
        : Results.NotFound());

app.MapPost("/bookings", async (CreateBookingRequest request, TicketDbContext db, IConfiguration config, ILoggerFactory loggerFactory) =>
{
    var logger = loggerFactory.CreateLogger("TicketApi");
    if (string.IsNullOrWhiteSpace(request.UserId))
        return Results.BadRequest(new { error = "UserId is required" });
    if (request.Quantity <= 0)
        return Results.BadRequest(new { error = "Quantity must be greater than zero" });

    var eventItem = await db.Events.FirstOrDefaultAsync(e => e.Id == request.EventId);
    if (eventItem is null)
        return Results.NotFound(new { error = "Event not found" });

    var booking = new Booking
    {
        Id = Guid.NewGuid(),
        EventId = request.EventId,
        UserId = request.UserId.Trim(),
        Quantity = request.Quantity,
        Status = BookingStatus.Pending,
        CreatedAt = DateTime.UtcNow
    };

    db.Bookings.Add(booking);
    await db.SaveChangesAsync();

    try
    {
        var rabbit = config.GetSection("RabbitMQ");
        var factory = new ConnectionFactory
        {
            HostName = rabbit["Host"] ?? "rabbitmq",
            Port = int.TryParse(rabbit["Port"], out var port) ? port : 5672,
            UserName = rabbit["User"] ?? "guest",
            Password = rabbit["Password"] ?? "guest"
        };
        using var connection = factory.CreateConnection();
        using var channel = connection.CreateModel();
        channel.QueueDeclare("booking.requests", durable: true, exclusive: false, autoDelete: false);

        var message = new BookingMessage(booking.Id, booking.EventId, booking.UserId, booking.Quantity);
        var body = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(message));
        var properties = channel.CreateBasicProperties();
        properties.Persistent = true;
        properties.CorrelationId = booking.Id.ToString();
        channel.BasicPublish("", "booking.requests", properties, body);

        logger.LogInformation("Published booking {BookingId} for event {EventId}", booking.Id, booking.EventId);
    }
    catch (Exception ex)
    {
        booking.Status = BookingStatus.Rejected;
        booking.RejectionReason = "Booking request could not be queued. Please retry.";
        booking.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        logger.LogError(ex, "Could not queue booking {BookingId}", booking.Id);
        return Results.Json(new
        {
            error = booking.RejectionReason,
            bookingId = booking.Id,
            status = booking.Status
        }, statusCode: StatusCodes.Status503ServiceUnavailable);
    }

    return Results.Accepted($"/bookings/{booking.Id}", booking);
});

app.MapGet("/bookings/{id:guid}", async (Guid id, TicketDbContext db) =>
    await db.Bookings.AsNoTracking().FirstOrDefaultAsync(b => b.Id == id)
        is { } booking
        ? Results.Ok(booking)
        : Results.NotFound());

app.MapGet("/users/{userId}/bookings", async (string userId, TicketDbContext db) =>
    Results.Ok(await db.Bookings.AsNoTracking()
        .Where(b => b.UserId == userId)
        .OrderByDescending(b => b.CreatedAt)
        .ToListAsync()));

app.Run();
