---
# Spanish translation of src/content/projects/pram-sort-merge.md (same file name = same project).
# DRAFT by Claude: review the wording.
summary: Dos algoritmos paralelos clásicos. Ordena 60,4 millones de vuelos en 117 ms en la GPU de un portátil.
role: Esta versión es mi propia reescritura y ampliación de dos proyectos de curso en equipo.
---

## Qué es

**CREW MERGE** y **CREW SORT**, de S. G. Akl: dos algoritmos pensados para una máquina paralela teórica (la PRAM), implementados en hardware real. En CUDA C sobre la GPU de un portátil, y en C con OpenMP sobre una CPU de 24 núcleos.

Los comparé con código secuencial y con las bibliotecas de NVIDIA, Thrust y CUB, usando dos conjuntos de datos reales: 60,4 millones de vuelos nacionales de EE. UU. ordenados por retraso de llegada, y dos listas ordenadas de las clasificaciones de Spotify (20,3 millones de entradas en total) mezcladas por reproducciones diarias.

## Resultados

Ordenar los 60,4 millones de vuelos. Los tiempos de GPU incluyen copiar los datos a la GPU y de vuelta.

| Método | Tiempo | vs. merge sort |
|---|---:|---:|
| Merge sort, 1 núcleo | 2.574,6 ms | 1,0× |
| CREW SORT, 24 núcleos de CPU | 315,7 ms | 8,2× |
| **CREW SORT, GPU** | **117,4 ms** | **21,9×** |
| Radix sort de CUB, GPU | 66,4 ms | 38,8× |

<figure>
<a href="/projects/pram-sort-merge/speedup.png"><img src="/projects/pram-sort-merge/speedup.png" width="1950" height="780" loading="lazy" alt="Dos gráficas de aceleración según el tamaño de la entrada. Ordenamiento: mi versión en GPU es entre 20 y 24 veces más rápida que merge sort, por debajo de la biblioteca CUB de NVIDIA. Mezcla: la GPU es solo unas 2 veces más rápida al contar las copias." /></a>
<figcaption>Aceleración frente al método secuencial más rápido. Izquierda: ordenamiento. Derecha: mezcla.</figcaption>
</figure>

## Qué aprendí

- **En la GPU, lo que ayudó fue el acceso a memoria.** Hacer las primeras rondas de mezcla en la memoria compartida de la GPU las bajó de unos 49 ms a 20,7 ms. Lanzar menos kernels, por sí solo, no cambió nada.
- **La versión de CPU choca con el ancho de banda de memoria.** Después de 16 hilos, cada ronda adicional de mezcla cuesta más o menos lo que ahorran los núcleos extra.
- **No vale la pena enviar una sola mezcla a la GPU.** Con 200 millones de claves, el 83 % del tiempo se va en copiar datos, y los 24 núcleos de la CPU terminan primero.
- **El radix sort de NVIDIA sigue siendo más rápido**, 2,6× sin contar las copias. No ordena por comparaciones, así que hace menos pasadas sobre los datos.

## Cómo ejecutarlo

Necesitas `gcc` con OpenMP y el toolkit de CUDA. Las pruebas usan datos sintéticos, así que no hay que descargar nada.

```sh
git clone https://github.com/Juanmipaez/pram-sort-merge
cd pram-sort-merge
make && make test
# sin GPU:
make cpu && make test-cpu
```

El [README](https://github.com/Juanmipaez/pram-sort-merge#readme) (en inglés) explica los datos, las mediciones y el hardware. El [documento de los algoritmos](https://github.com/Juanmipaez/pram-sort-merge/blob/main/docs/algorithms.md) explica por qué son correctos y cómo se deducen sus tiempos de ejecución.

## Créditos

Surgió de dos proyectos del curso *Computación Paralela* en la UNAL, hechos con Rusbel Jaramillo y Juan Camilo Marín.
