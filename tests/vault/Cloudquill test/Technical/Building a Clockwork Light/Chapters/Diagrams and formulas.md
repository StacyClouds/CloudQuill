---
order: 3
status: draft
part: 
---
The winding cycle runs in a loop.

```mermaid The winding cycle
flowchart LR
  A[Wind the spring] --> B[Lens turns]
  B --> C{Four hours?}
  C -->|yes| A
  C -->|no| B
```

## The maths

The lens turns at $\omega = \frac{2\pi}{T}$ radians per second, where $T$ is the period. Prices like $5 and $10 stay as text.

$$
E_k = \frac{1}{2} I \omega^2
$$

The keeper's rule, as a formula:

$$
\sum_{i=1}^{n} t_i \leq 4\,\text{h}
$$

## Who does what

```mermaid
sequenceDiagram
  Keeper->>Engine: wind
  Engine-->>Lens: turn
  Lens-->>Ship: flash
```

Code is left exactly as written, even with Obsidian syntax in it:

```python
if a == b == c:  # ==not a highlight== %%not a comment%%
    print("$not maths$", "[[not a link]]")
```
