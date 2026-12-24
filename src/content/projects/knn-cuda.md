---
title: GPU k-Nearest Neighbors
summary: Classifies 116K points against 465K in 1.59 s, 56× faster than 24 CPU threads.
status: done
stack: [C, CUDA, OpenMP, Python]
role: This version is my own rewrite and extension of a team course project.
repo: https://github.com/Juanmipaez/knn-cuda
featured: true
order: 3
---

## What it is

A brute-force k-nearest neighbors classifier for the [Forest Cover Type](https://archive.ics.uci.edu/dataset/31/covertype) dataset: 581,012 plots of land, 54 features, 7 classes. To classify a plot, it measures the distance to every reference plot and takes a vote among the $k$ closest.

On the full dataset that is about 54 billion distances. The project starts from a single-thread version, moves to all CPU cores with OpenMP, and then optimizes the GPU version step by step.

## Results

Full dataset (464,810 reference plots × 116,202 to classify), $k = 3$, on an RTX 5070 Laptop. The labels match the single-thread version exactly.

| Version | Time | vs. 1 thread |
|---|---:|---:|
| CPU, 1 thread | 610.3 s | 1× |
| OpenMP, 24 threads | 88.73 s | 7× |
| CUDA v0: direct port | 16.82 s | 36× |
| CUDA v1: shared memory | 1.94 s | 314× |
| **CUDA v2: matrix product** | **1.59 s** | **384×** |

<figure>
<a href="/projects/knn-cuda/full-time.png"><img src="/projects/knn-cuda/full-time.png" width="1050" height="600" loading="lazy" alt="Bar chart of total time per version on a logarithmic scale, from 610.3 seconds with one CPU thread down to 1.59 seconds with CUDA v2 and cuBLAS." /></a>
<figcaption>Total time per version, on a logarithmic scale.</figcaption>
</figure>

## What I learned

- **Restructuring memory access was the biggest step.** Streaming the reference plots through the GPU's shared memory, instead of having every thread read them from global memory, cut the time 7.9× on a 20,000 × 20,000 test.
- **The matrix formulation isn't always better.** Writing the distances as $\lVert q - r \rVert^2 = \lVert q \rVert^2 + \lVert r \rVert^2 - 2\,q \cdot r$ turns most of the work into a matrix product. It wins on the full dataset for small $k$, but from about $k = 30$ the shared-memory version is faster.
- **Heat changes the numbers.** GPU benchmarks run right after long CPU ones came out up to 4× slower, so I measured them again with the laptop idle.

## How to run

You need `gcc` with OpenMP, CUDA and Python 3.

```sh
git clone https://github.com/Juanmipaez/knn-cuda
cd knn-cuda
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/download_data.py
.venv/bin/python scripts/prepare_data.py
make && make test
```

The commands for each version, the benchmarks and the hardware details are in the [README](https://github.com/Juanmipaez/knn-cuda#readme).

## Credits

It started as a course project for *Computación Paralela* at UNAL, made with Rusbel Jaramillo and Juan Camilo Marín. Dataset: J. Blackard (1998), *Covertype*, UCI Machine Learning Repository.
