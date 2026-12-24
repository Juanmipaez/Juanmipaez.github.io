---
# Spanish translation of src/content/projects/knn-cuda.md. DRAFT by Claude: review the wording.
summary: Clasifica 116 mil puntos contra 465 mil en 1,59 s, 56× más rápido que 24 hilos de CPU.
role: Esta versión es mi propia reescritura y ampliación de un proyecto de curso en equipo.
---

## Qué es

Un clasificador de k vecinos más cercanos por fuerza bruta para el conjunto de datos [Forest Cover Type](https://archive.ics.uci.edu/dataset/31/covertype): 581.012 parcelas de terreno, 54 variables, 7 clases. Para clasificar una parcela, mide la distancia a todas las parcelas de referencia y vota entre las $k$ más cercanas.

Con el conjunto completo son unos 54 mil millones de distancias. El proyecto parte de una versión de un hilo, pasa a todos los núcleos de la CPU con OpenMP, y luego optimiza la versión de GPU paso a paso.

## Resultados

Conjunto completo (464.810 parcelas de referencia × 116.202 por clasificar), $k = 3$, en una RTX 5070 de portátil. Las etiquetas coinciden exactamente con las de la versión de un hilo.

| Versión | Tiempo | vs. 1 hilo |
|---|---:|---:|
| CPU, 1 hilo | 610,3 s | 1× |
| OpenMP, 24 hilos | 88,73 s | 7× |
| CUDA v0: versión directa | 16,82 s | 36× |
| CUDA v1: memoria compartida | 1,94 s | 314× |
| **CUDA v2: producto de matrices** | **1,59 s** | **384×** |

<figure>
<a href="/projects/knn-cuda/full-time.png"><img src="/projects/knn-cuda/full-time.png" width="1050" height="600" loading="lazy" alt="Gráfica de barras del tiempo total por versión en escala logarítmica, desde 610,3 segundos con un hilo de CPU hasta 1,59 segundos con CUDA v2 y cuBLAS." /></a>
<figcaption>Tiempo total por versión, en escala logarítmica.</figcaption>
</figure>

## Qué aprendí

- **Reestructurar el acceso a memoria fue el paso más grande.** Pasar las parcelas de referencia por la memoria compartida de la GPU, en vez de que cada hilo las lea de la memoria global, redujo el tiempo 7,9× en una prueba de 20.000 × 20.000.
- **La formulación matricial no siempre es mejor.** Escribir las distancias como $\lVert q - r \rVert^2 = \lVert q \rVert^2 + \lVert r \rVert^2 - 2\,q \cdot r$ convierte casi todo el trabajo en un producto de matrices. Gana con el conjunto completo y $k$ pequeño, pero desde $k = 30$, más o menos, la versión de memoria compartida es más rápida.
- **El calor cambia los números.** Las mediciones de GPU hechas justo después de las largas de CPU salieron hasta 4× más lentas, así que las repetí con el portátil en reposo.

## Cómo ejecutarlo

Necesitas `gcc` con OpenMP, CUDA y Python 3.

```sh
git clone https://github.com/Juanmipaez/knn-cuda
cd knn-cuda
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/download_data.py
.venv/bin/python scripts/prepare_data.py
make && make test
```

Los comandos de cada versión, las mediciones y los detalles del hardware están en el [README](https://github.com/Juanmipaez/knn-cuda#readme) (en inglés).

## Créditos

Empezó como un proyecto del curso *Computación Paralela* en la UNAL, hecho con Rusbel Jaramillo y Juan Camilo Marín. Datos: J. Blackard (1998), *Covertype*, UCI Machine Learning Repository.
