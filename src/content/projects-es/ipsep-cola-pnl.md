---
# Spanish translation of src/content/projects/ipsep-cola-pnl.md. DRAFT by Claude: review the wording.
summary: Dibujar un grafo dirigido como un problema de optimización no lineal, con todas las flechas hacia abajo. Los dos métodos están programados desde cero.
role: Proyecto de curso individual.
---

## Qué es

Una receta, el plan de estudios de una carrera o las dependencias de un paquete de software son grafos dirigidos. Este proyecto busca un buen dibujo: nodos ubicados de modo que las distancias en el papel se parezcan a las distancias en el grafo, con todas las flechas hacia abajo y todo dentro de la página.

Como problema de optimización, minimiza el *estrés* del dibujo,

$$
\sigma(x, y) = \sum_{i<j} w_{ij} \left( \lVert p_i - p_j \rVert - d_{ij} \right)^2,
$$

sujeto a $y_v + g \le y_u$ para cada arista $u \to v$. Sigue el método IPSep-CoLa de Dwyer, Koren y Marriott (2006).

La función no es convexa, así que la resuelvo por *mayorización del estrés*: cada iteración la reemplaza por dos programas cuadráticos convexos, uno por eje. Resuelvo el horizontal con proyección del gradiente y el vertical con un método de conjunto activo primal, sin una biblioteca de optimización.

## Resultados

| Grafo | Nodos | Aristas | Estrés inicial | Estrés final | Iteraciones |
|---|---:|---:|---:|---:|---:|
| Receta de arepas con queso | 10 | 10 | 32,43 | 8,05 | 27 |
| Dependencias de `jupyter-server` | 49 | 76 | 3.632,44 | 313,86 | 75 |

Las dos corridas tardan menos de 0,2 s. Los dibujos finales cumplen todas las restricciones salvo error de redondeo, y los verifiqué con las condiciones de optimalidad KKT. Como el problema no es convexo, el resultado depende del dibujo inicial y no hay garantía de que sea el mínimo global.

<figure>
<a href="/projects/ipsep-cola-pnl/recipe.png"><img src="/projects/ipsep-cola-pnl/recipe.png" width="1386" height="674" loading="lazy" alt="La receta de arepas dibujada como grafo, antes y después de optimizar. Después, los ingredientes quedan juntos arriba y los pasos bajan un nivel a la vez." /></a>
<figcaption>La receta de arepas, antes y después. Las flechas naranjas son las restricciones que se cumplen con igualdad.</figcaption>
</figure>

## Cómo ejecutarlo

Necesitas Python 3.14.

```sh
git clone https://github.com/Juanmipaez/ipsep-cola-pnl
cd ipsep-cola-pnl/entrega3/codigo
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python scripts/correr_todo.py   # unos 30 s: figuras, animaciones y tablas
```

Ahí también están el [documento completo](https://github.com/Juanmipaez/ipsep-cola-pnl/blob/main/entrega3/documento/main.pdf) y el [video](https://youtu.be/DTKpYs5cpV4). Fue el proyecto de *Programación No Lineal* en la UNAL, y [mis apuntes de ese curso](/es/library/programacion-no-lineal) están en la biblioteca.
