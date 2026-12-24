---
title: Graph Layout with Separation Constraints
summary: Drawing a directed graph as a nonlinear optimization problem, with every arrow pointing down. Both solvers written from scratch.
status: done
stack: [Python, NumPy, SciPy, LaTeX]
role: Individual course project.
repo: https://github.com/Juanmipaez/ipsep-cola-pnl
demo: https://youtu.be/DTKpYs5cpV4
demoKind: video
order: 4
---

## What it is

A recipe, a degree plan or the dependencies of a software package are all directed graphs. This project looks for a good drawing of one: nodes placed so that distances on paper match distances in the graph, with every arrow pointing down and everything inside the page.

As an optimization problem, it minimizes the *stress* of the drawing,

$$
\sigma(x, y) = \sum_{i<j} w_{ij} \left( \lVert p_i - p_j \rVert - d_{ij} \right)^2,
$$

subject to $y_v + g \le y_u$ for every edge $u \to v$. It follows the IPSep-CoLa method of Dwyer, Koren and Marriott (2006).

The function isn't convex, so I solve it by *stress majorization*: each iteration replaces it with two convex quadratic programs, one per axis. I solve the horizontal one with gradient projection and the vertical one with a primal active-set method, without an optimization library.

## Results

| Graph | Nodes | Edges | Initial stress | Final stress | Iterations |
|---|---:|---:|---:|---:|---:|
| Recipe for cheese arepas | 10 | 10 | 32.43 | 8.05 | 27 |
| Dependencies of `jupyter-server` | 49 | 76 | 3,632.44 | 313.86 | 75 |

Both runs take under 0.2 s. The final drawings meet every constraint up to rounding error, and I checked them against the KKT optimality conditions. Since the problem isn't convex, the result depends on the starting drawing, and it isn't guaranteed to be the global minimum.

<figure>
<a href="/projects/ipsep-cola-pnl/recipe.png"><img src="/projects/ipsep-cola-pnl/recipe.png" width="1386" height="674" loading="lazy" alt="The arepa recipe drawn as a graph, before and after optimizing. After, the ingredients sit close together at the top and the steps go down one level at a time." /></a>
<figcaption>The arepa recipe, before and after. Orange arrows are the constraints that hold with equality.</figcaption>
</figure>

## How to run

You need Python 3.14.

```sh
git clone https://github.com/Juanmipaez/ipsep-cola-pnl
cd ipsep-cola-pnl/entrega3/codigo
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python scripts/correr_todo.py   # about 30 s: figures, animations and tables
```

The [full report](https://github.com/Juanmipaez/ipsep-cola-pnl/blob/main/entrega3/documento/main.pdf) and the [video](https://youtu.be/DTKpYs5cpV4) are in Spanish. It was the project for *Programación No Lineal* at UNAL, and [my notes for that course](/library/programacion-no-lineal) are in the library.
