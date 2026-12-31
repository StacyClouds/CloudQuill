---
order: 2
status: idea
part: 
---
Every keeper kept a log. Here it is as a record type.

## The record

```csharp
public record LogEntry(DateTime At, string Weather, bool Wound)
{
    public bool Late => !Wound && At.Hour % 4 == 0;
}
```

## Storing it

```sql
SELECT at, weather FROM log WHERE wound = false ORDER BY at;
```

A block with no language is shown plainly:

```
14:00  wound   fair
18:00  wound   rain
```
