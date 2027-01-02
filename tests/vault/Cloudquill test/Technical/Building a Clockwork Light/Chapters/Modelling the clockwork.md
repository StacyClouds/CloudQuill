---
order: 1
status: draft
part: 
---
The clockwork has one job: turn the lens at a steady speed. We'll model it in a few languages.

## The spring

A wound spring stores energy and releases it slowly. Call `wind()` every four hours.

```python
class Spring:
    """A spring that runs down over four hours."""
    def __init__(self, hours: float = 4.0):
        self.left = hours  # hours of turning left

    def tick(self, minutes: int) -> bool:
        self.left -= minutes / 60
        return self.left > 0
```

### Winding it

```typescript
export function wind(spring: { left: number }): void {
  spring.left = 4 // full again
  console.log(`Wound at ${new Date().toISOString()}`)
}
```

## The lens

| Part | Turns per minute | Weight (kg) |
|:-----|:----------------:|------------:|
| Small lens | 7.5 | 120 |
| Large lens | 6 | 2,400 |
| Fog bell | 0 | 85 |

The large lens floats in a bath of mercury, which is why it turns so easily.
