---
title: Parallel Sort & Merge
summary: Two textbook parallel algorithms. Sorts 60.4 million flights in 117 ms on a laptop GPU.
status: done
stack: [C, CUDA, OpenMP, Python]
role: This version is my own rewrite and extension of two team course projects.
repo: https://github.com/Juanmipaez/pram-sort-merge
featured: true
order: 1
---

## What it is

S. G. Akl's **CREW MERGE** and **CREW SORT**, two algorithms designed for a theoretical parallel machine (the PRAM), implemented on real hardware: CUDA C on a laptop GPU, and C with OpenMP on a 24-core CPU.

I measured them against sequential code and against NVIDIA's own libraries, Thrust and CUB, on two real datasets: 60.4 million U.S. domestic flights sorted by arrival delay, and two sorted lists of Spotify chart entries (20.3 million in total) merged by daily streams.

## Results

Sorting all 60.4 million flights. GPU times include copying the data to the GPU and back.

| Method | Time | vs. merge sort |
|---|---:|---:|
| Merge sort, 1 core | 2,574.6 ms | 1.0× |
| CREW SORT, 24 CPU cores | 315.7 ms | 8.2× |
| **CREW SORT, GPU** | **117.4 ms** | **21.9×** |
| CUB radix sort, GPU | 66.4 ms | 38.8× |

<figure>
<a href="/projects/pram-sort-merge/speedup.png"><img src="/projects/pram-sort-merge/speedup.png" width="1950" height="780" loading="lazy" alt="Two line charts of speedup against input size. Sorting: my GPU sort stays between 20 and 24 times faster than merge sort, below NVIDIA's CUB library. Merging: the GPU is only about 2 times faster once copies are counted." /></a>
<figcaption>Speedup over the fastest sequential method. Left: sorting. Right: merging.</figcaption>
</figure>

## What I learned

- **Memory access was the GPU win.** Running the first merge rounds in the GPU's shared memory took them from about 49 ms to 20.7 ms. Launching fewer kernels, on its own, changed nothing.
- **The CPU version hits a memory wall.** Past 16 threads, each extra merge round costs about what the extra cores save.
- **A single merge isn't worth sending to the GPU.** At 200 million keys, 83% of the time is spent copying data, and the 24 CPU cores finish first.
- **NVIDIA's radix sort is still faster**, by 2.6× without counting copies. It isn't a comparison sort, so it makes fewer passes over the data.

## How to run

You need `gcc` with OpenMP and the CUDA toolkit. The tests use synthetic data, so there is nothing to download.

```sh
git clone https://github.com/Juanmipaez/pram-sort-merge
cd pram-sort-merge
make && make test
# without a GPU:
make cpu && make test-cpu
```

The [README](https://github.com/Juanmipaez/pram-sort-merge#readme) covers the datasets, the benchmarks and the hardware. The [algorithms write-up](https://github.com/Juanmipaez/pram-sort-merge/blob/main/docs/algorithms.md) explains why they are correct and how their running times are derived.

## Credits

It grew out of two course projects for *Computación Paralela* at UNAL, made with Rusbel Jaramillo and Juan Camilo Marín.
