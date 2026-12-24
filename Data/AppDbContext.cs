using DrillingMonitorApi.Models;
using Microsoft.EntityFrameworkCore;

namespace DrillingMonitorApi.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<Well> Wells => Set<Well>();
    public DbSet<Measurement> Measurements => Set<Measurement>();
    public DbSet<Forecast> Forecasts => Set<Forecast>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Well>(entity =>
        {
            entity.Property(w => w.Name).IsRequired();
            entity.Property(w => w.Field).IsRequired();
            entity.Property(w => w.Cluster).IsRequired();
        });

        modelBuilder.Entity<Measurement>(entity =>
        {
            entity.Property(m => m.DominantRock).IsRequired();
            entity.HasIndex(m => new { m.WellId, m.Depth }).IsUnique();
            entity.HasOne<Well>()
                .WithMany()
                .HasForeignKey(m => m.WellId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Forecast>(entity =>
        {
            entity.Property(f => f.ModelName).IsRequired();
            entity.HasIndex(f => new { f.WellId, f.Depth, f.ModelName }).IsUnique();
            entity.HasIndex(f => f.ModelName);
            entity.HasOne<Well>()
                .WithMany()
                .HasForeignKey(f => f.WellId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
