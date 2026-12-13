# Exercise: Undirected Graph Using an Adjacency Matrix

## 1. Introduction

In this exercise, you will implement an undirected graph with generic vertices using an **adjacency matrix**.

Unlike the adjacency-set representation studied in class, this implementation stores edges in a two-dimensional boolean array. Since vertices can be objects of any type, a dictionary is used to associate each vertex with an integer index, corresponding to its row and column in the adjacency matrix. 

The graph **does not allow self-loops** (edges connecting a vertex to itself). Furthermore, inserting an edge that already exists must not create a duplicate.

You must complete the public methods of the `MatrixGraph<V>` class, which implements the `Graph<V>` interface.

### Efficiency requirements

**Efficiency is a major part of the assessment.** Correct implementations that perform unnecessary operations or use unnecessarily expensive algorithms may receive significantly lower marks.

In particular:

- Use the available data structures according to their strengths.
- Avoid unnecessary searches, traversals, allocations, and intermediate collections.
- Take advantage of the symmetry of the adjacency matrix to avoid examining both representations of the same edge.
- Use dictionary operations when they provide a more efficient way to locate vertices.
- Avoid examining unused positions of the adjacency matrix.

You should aim for the **best time complexity reasonably achievable with the provided representation**.

For complexity analysis, you may assume that:

- Accessing an element of an array or adjacency matrix takes **O(1)** time.
- `JDKHashDictionary` implements the `Dictionary` interface studied during the course, using a hash table to store key-value associations. Its basic operations, such as searching, inserting, and deleting associations, take **O(1) expected time**.

## 2. Internal representation

The class contains the following attributes:

- **`boolean[][] matrix`**: A square adjacency matrix. The entries `matrix[i][j]` and `matrix[j][i]` are `true` if there is an edge between the vertices at indices `i` and `j`.
- **`Dictionary<V, Integer> vertexToIndex`**: Maps each vertex to its index (row and column) in the matrix.
- **`V[] indexToVertex`**: Maps each occupied index back to its corresponding vertex.
- **`int numVertices`**: The current number of vertices.

The following invariants must always hold:

1. The occupied vertex indices are exactly `0, 1, ..., numVertices - 1`. The remaining indices are unused capacity for future vertices.
2. The dictionary and the vertex array represent inverse mappings, i.e., `vertexToIndex.valueOf(v)` returns `i`, if and only if `indexToVertex[i]` returns `v`.
3. The adjacency matrix is square and symmetric.
4. Since self-loops are forbidden, `matrix[i][i]` is always `false`.
5. All matrix entries corresponding to unused rows and columns are `false`.
6. Unused positions of `indexToVertex` contain `null`.
7. The capacity of the matrix and the length of `indexToVertex` are equal.

### Removing vertices

When a vertex is removed, the remaining vertices must continue to occupy consecutive indices in the matrix.

To achieve this efficiently, unless the removed vertex is already the last one, the vertex at the last occupied index must be moved into the position of the removed vertex. This requires transferring the adjacency information from the last occupied row and column of the matrix to the row and column of the removed vertex, and updating both mappings (`vertexToIndex` and `indexToVertex`) for the moved vertex.

**Example**

Suppose the graph contains four vertices with the following indices:

- `A → 0`
- `B → 1`
- `C → 2`
- `D → 3`

If vertex `B` is removed, vertex `D`, which is at the last occupied index, must be moved from index `3` to index `1`.

After the removal, the mappings must be:

- `A → 0`
- `D → 1`
- `C → 2`

And `indexToVertex[1]` must now be set to `D`.

The adjacency information of `D`, previously stored in row and column `3`, must now be represented in row and column `1`. All edges incident to `B` must disappear, while the edges between the remaining vertices must be preserved.

Finally, row and column `3`, that has now become unused, must be set to `false`, and the corresponding position in `indexToVertex[3]` must be set to `null`.

### Capacity management

The private method `doubleCapacity()` is already implemented and must not be modified.

It doubles the capacity of both the adjacency matrix and the vertex array, preserving their existing contents. New positions in the matrix are initialized to `false`, and new positions in the vertex array are initialized to `null`.

You must call this method **only when inserting a new vertex and the current capacity is exhausted**.

### Dictionary lookups

The method `vertexToIndex.valueOf(vertex)` returns an `Integer`, or `null` if the vertex is not present.

Therefore, when the absence of a vertex must be checked, store the result in an **`Integer` variable, not an `int` variable**.

Assigning `null` to an `int` through automatic unboxing causes a `NullPointerException`, preventing the method from handling the missing vertex as specified.

You may assume that vertex arguments are non-null and that the supplied vertices have correctly implemented `equals()` and `hashCode()` methods.

## 3. Methods to implement

### 3.1. `isEmpty()`

Return `true` if the graph contains no vertices, and `false` otherwise.

**Efficiency:** This operation must run in constant time.

### 3.2. `addVertex(V vertex)`

Insert the given vertex into the graph.

- If the vertex already exists, leave the graph unchanged.
- If the current capacity is exhausted, call `doubleCapacity()` before inserting the vertex.
- Assign the new vertex to the next available index.
- The new vertex must initially have no incident edges.

**Efficiency:** Inserting a vertex must take expected constant time when no capacity expansion is required.

### 3.3. `addEdge(V vertex1, V vertex2)`

Insert an undirected edge between the two given vertices.

- Both vertices must already belong to the graph.
- Self-loops, i.e., edges between the same vertex, are not allowed.
- If the edge already exists, leave the graph unchanged.
- The adjacency matrix must remain symmetric.

**Exceptions:**

- Throw `GraphException` if either vertex is absent.
- Throw `GraphException` if both arguments represent the same vertex.

**Efficiency:** This operation must take expected constant time.

### 3.4. `deleteEdge(V vertex1, V vertex2)`

Remove the edge connecting the two given vertices.

- If either vertex is absent, leave the graph unchanged.
- If the edge does not exist, leave the graph unchanged.
- The adjacency matrix must remain symmetric.

**Efficiency:** This operation must take expected constant time.

### 3.5. `deleteVertex(V vertex)`

Remove the given vertex and all its incident edges.

- If the vertex is absent, leave the graph unchanged.
- The remaining vertices must occupy consecutive indices.
- If necessary, move the last vertex into the deleted vertex's position, as described in Section 2.
- Update the dictionary, vertex array, and adjacency matrix consistently.
- All matrix entries involving the newly unused position must be set to `false`.

**Efficiency:** The implementation must take expected O(n) time, where n is the number of vertices.

### 3.6. `vertices()`

Return a new set containing all vertices currently in the graph.

- Each vertex must appear exactly once.
- The order of the vertices is irrelevant.

### 3.7. `edges()`

Return a new set containing all edges in the graph.

- Each undirected edge must appear exactly once.
- The order of the edges is irrelevant.

### 3.8. `numberOfVertices()`

Return the number of vertices currently in the graph.

**Efficiency:** This operation must run in constant time.

### 3.9. `numberOfEdges()`

Return the number of undirected edges currently in the graph.

The number of edges is **not stored as an attribute** and must be calculated whenever this method is called.

Each undirected edge must be counted exactly once. Do not construct a new set of edges; instead count the number of edges directly from the adjacency matrix.

### 3.10. `successors(V vertex)`

Return a new set containing all vertices adjacent to the given vertex.

**Exceptions:**

- Throw `GraphException` if the given vertex is absent.

### 3.11. `degree(V vertex)`

Return the degree of the given vertex, defined as the number of edges incident to it. Do not construct a new set of adjacent vertices; instead count the number of edges directly from the adjacency matrix.

**Exceptions:**

- Throw `GraphException` if the given vertex is absent.

