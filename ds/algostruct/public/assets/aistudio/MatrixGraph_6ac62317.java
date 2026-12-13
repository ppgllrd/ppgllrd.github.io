package org.uma.ed.datastructures.graph;

import org.uma.ed.datastructures.dictionary.Dictionary;
import org.uma.ed.datastructures.dictionary.JDKHashDictionary;
import org.uma.ed.datastructures.set.BitSet;
import org.uma.ed.datastructures.set.JDKHashSet;
import org.uma.ed.datastructures.set.Set;

import java.util.Arrays;
import java.util.StringJoiner;

/**
 * An implementation of the {@link Graph} interface using an adjacency matrix.
 * <p>
 * Each vertex is assigned an integer index. A dictionary maps vertices to indices,
 * an array maps indices back to vertices, and a {@link BitSet} records which indices
 * are occupied. Deleted indices are reused, starting with the smallest available one.
 * <p>
 * This representation is particularly suitable for dense graphs. Adding and
 * deleting edges take O(1) time, while obtaining the neighbors of a vertex
 * requires examining the occupied portion of its matrix row.
 * <p>
 * The graph is undirected. Self-loops are not permitted and
 * one adjacent vertex, consistently with the adjacency-set representation.
 *
 * @param <V> the type of the vertices in the graph.
 *
 * @author Pepe Gallardo, Data Structures, Grado en Informática. UMA.
 */
public class MatrixGraph<V> implements Graph<V> {
  /** Default initial capacity, expressed as a number of vertices. */
  private static final int DEFAULT_INITIAL_CAPACITY = 8;

  /** Adjacency matrix; the matrix is always square. */
  private boolean[][] matrix;

  /** Dictionary mapping each vertex to its matrix index. */
  private final Dictionary<V, Integer> vertexToIndex;

  /** Array mapping occupied indices back to their vertices. */
  private V[] indexToVertex;

  /** Set of currently occupied indices. */
  private final BitSet occupiedIndices;

  /** Number of edges */
  private int numberOfEdges;

  /*
   * INVARIANT:
   * - matrix.length == indexToVertex.length.
   * - Each row of matrix has length matrix.length.
   * - The indices in occupiedIndices are exactly those assigned to vertices.
   * - vertexToIndex and indexToVertex define inverse mappings on occupied indices.
   * - Entries involving unoccupied indices are false.
   * - matrix[i][j] == matrix[j][i] for all indices i and j.
   * - numberOfEdges counts true entries with i <= j.
   */

  /**
   * Constructs an empty {@code MatrixGraph} with the default capacity.
   * <p> Time complexity: O(C^2), where C is the initial capacity.
   */
  @SuppressWarnings("unchecked")
  public MatrixGraph() {
    matrix = new boolean[DEFAULT_INITIAL_CAPACITY][DEFAULT_INITIAL_CAPACITY];
    vertexToIndex = JDKHashDictionary.empty();
    indexToVertex = (V[]) new Object[DEFAULT_INITIAL_CAPACITY];
    occupiedIndices = BitSet.empty();
    numberOfEdges = 0;
  }

  /**
   * Creates an empty {@code MatrixGraph}.
   * <p> Time complexity: O(1), for the fixed default capacity.
   *
   * @param <V> the type of vertices in the graph.
   * @return an empty {@code MatrixGraph}.
   */
  public static <V> MatrixGraph<V> empty() {
    return new MatrixGraph<>();
  }

  /**
   * Creates a {@code MatrixGraph} from a set of vertices and edges.
   * <p> All endpoints of the supplied edges must belong to {@code vertices}.
   *
   * @param <V> the type of vertices in the graph.
   * @param vertices the initial set of vertices.
   * @param edges the initial set of edges.
   * @return a new {@code MatrixGraph} containing the supplied vertices and edges.
   * @throws GraphException if an edge has an endpoint not in the graph.
   */
  public static <V> MatrixGraph<V> of(Set<V> vertices, Set<Edge<V>> edges) {
    MatrixGraph<V> graph = empty();
    for (V vertex : vertices) {
      graph.addVertex(vertex);
    }
    for (Edge<V> edge : edges) {
      graph.addEdge(edge.vertex1(), edge.vertex2());
    }
    return graph;
  }

  /**
   * Creates a {@code MatrixGraph} containing the same vertices and edges
   * as another graph.
   *
   * @param <V> the type of vertices in the graph.
   * @param graph the graph to copy.
   * @return a new {@code MatrixGraph} containing the same graph.
   */
  public static <V> MatrixGraph<V> copyOf(Graph<V> graph) {
    return of(graph.vertices(), graph.edges());
  }

  /**
   * Doubles the capacity of the adjacency matrix and vertex array.
   * <p> Time complexity: O(C^2), where C is the old capacity.
   */
  private void expandCapacity() {
    int oldCapacity = matrix.length;
    if (oldCapacity > (Integer.MAX_VALUE / 2)) {
      throw new OutOfMemoryError("Graph capacity exceeded");
    }
    int newCapacity = oldCapacity * 2;
    boolean[][] newMatrix = new boolean[newCapacity][newCapacity];
    for (int i = 0; i < oldCapacity; i++) {
      System.arraycopy(matrix[i], 0, newMatrix[i], 0, oldCapacity);
    }
    matrix = newMatrix;
    indexToVertex = Arrays.copyOf(indexToVertex, newCapacity);
  }

  /** Returns the vertex stored at an occupied index. */
  private V vertexAt(int index) {
    return indexToVertex[index];
  }

  /**
   * {@inheritDoc}
   * <p> Time complexity: O(1)
   */
  @Override
  public boolean isEmpty() {
    return vertexToIndex.isEmpty();
  }

  /**
   * {@inheritDoc}
   * <p> Time complexity: O(W) to find a free index, plus O(C^2) if the
   * matrix must grow, where W is the number of examined bit-set words and
   * C is the current matrix capacity. Dictionary operations are assumed
   * to take O(1) expected time.
   */
  @Override
  public void addVertex(V vertex) {
    if (vertexToIndex.isDefinedAt(vertex)) {
      return;
    }
    int index = occupiedIndices.nextMissing(0);
    if (index >= matrix.length) {
      expandCapacity();
    }
    vertexToIndex.insert(vertex, index);
    indexToVertex[index] = vertex;
    occupiedIndices.insert(index);
  }

  /**
   * {@inheritDoc}
   * <p> Time complexity: O(1) expected, excluding dictionary hash costs.
   *
   * @throws GraphException if either vertex is absent.
   */
  @Override
  public void addEdge(V vertex1, V vertex2) {
    Integer i = vertexToIndex.valueOf(vertex1);
    if (i == null) {
      throw new GraphException("addEdge: vertex " + vertex1 + " is not in the graph.");
    }
    Integer j = vertexToIndex.valueOf(vertex2);
    if (j == null) {
      throw new GraphException("addEdge: vertex " + vertex2 + " is not in the graph.");
    }
    if (!matrix[i][j]) {
      matrix[i][j] = true;
      matrix[j][i] = true;
      numberOfEdges++;
    }
  }

  /**
   * {@inheritDoc}
   * <p> If either endpoint is absent, the graph is unchanged.
   * <p> Time complexity: O(1) expected, excluding dictionary hash costs.
   */
  @Override
  public void deleteEdge(V vertex1, V vertex2) {
    Integer i = vertexToIndex.valueOf(vertex1);
    Integer j = vertexToIndex.valueOf(vertex2);
    if (i != null && j != null && matrix[i][j]) {
      matrix[i][j] = false;
      matrix[j][i] = false;
      numberOfEdges--;
    }
  }

  /**
   * {@inheritDoc}
   * <p> The removed vertex's index becomes available for reuse.
   * <p> Time complexity: O(R + W), where R is the number of matrix positions
   * up to the largest occupied index and W accounts for updating the bit set.
   */
  @Override
  public void deleteVertex(V vertex) {
    Integer index = vertexToIndex.valueOf(vertex);
    if (index == null) {
      return;
    }
    // Clear every incident edge, exactly once.
    for (int j = occupiedIndices.ceiling(0); j >= 0;
         j = occupiedIndices.ceiling(j + 1)) {
      if (matrix[index][j]) {
        matrix[index][j] = false;
        matrix[j][index] = false;
        numberOfEdges--;
      }
    }
    occupiedIndices.delete(index);
    vertexToIndex.delete(vertex);
    indexToVertex[index] = null;
  }

  /**
   * {@inheritDoc}
   * <p> Returns a new set, so modifying it does not affect the graph.
   * <p> Time complexity: O(n) expected, where n is the number of vertices.
   */
  @Override
  public Set<V> vertices() {
    return JDKHashSet.from(vertexToIndex.keys());
  }

  /**
   * {@inheritDoc}
   * <p> Each undirected edge is returned exactly once.
   * <p> Time complexity: O(n^2 + W), where n is the number of
   * vertices and W is the number of bitset words examined.
   */
  @Override
  public Set<Edge<V>> edges() {
    Set<Edge<V>> result = JDKHashSet.empty();

    for (int i = occupiedIndices.ceiling(0); i >= 0;
         i = occupiedIndices.ceiling(i + 1)) {

      for (int j = occupiedIndices.ceiling(i + 1); j >= 0;
           j = occupiedIndices.ceiling(j + 1)) {

        if (matrix[i][j]) {
          result.insert(Edge.of(vertexAt(i), vertexAt(j)));
        }
      }
    }
    return result;
  }

  /**
   * {@inheritDoc}
   * <p> Time complexity: O(1)
   */
  @Override
  public int numberOfVertices() {
    return vertexToIndex.size();
  }

  /**
   * {@inheritDoc}
   * <p> Time complexity: O(1)
   */
  @Override
  public int numberOfEdges() {
    return numberOfEdges;
  }

  /**
   * {@inheritDoc}
   * <p> Returns a new set of adjacent vertices.
   * <p> Time complexity: O(R), where R is one plus the largest occupied index.
   *
   * @throws GraphException if the vertex is absent.
   */
  @Override
  public Set<V> successors(V vertex) {
    Integer index = vertexToIndex.valueOf(vertex);
    if (index == null) {
      throw new GraphException("successors: vertex " + vertex + " is not in the graph.");
    }
    Set<V> result = JDKHashSet.empty();
    for (int j = occupiedIndices.ceiling(0); j >= 0;
         j = occupiedIndices.ceiling(j + 1)) {
      if (matrix[index][j]) {
        result.insert(vertexAt(j));
      }
    }
    return result;
  }

  /**
   * {@inheritDoc}
   * <p> Time complexity: O(R), where R is one plus the largest occupied index.
   *
   * @throws GraphException if the vertex is absent.
   */
  @Override
  public int degree(V vertex) {
    Integer index = vertexToIndex.valueOf(vertex);
    if (index == null) {
      throw new GraphException("degree: vertex " + vertex + " is not in the graph.");
    }
    int degree = 0;
    for (int j = occupiedIndices.ceiling(0); j >= 0;
         j = occupiedIndices.ceiling(j + 1)) {
      if (matrix[index][j]) {
        degree++;
      }
    }
    return degree;
  }

  /**
   * Returns a representation of the graph containing its vertices and edges.
   */
  @Override
  public String toString() {
    String className = getClass().getSimpleName();
    StringJoiner verticesSJ = new StringJoiner(", ", "vertices(", ")");
    for (V vertex : vertices()) {
      verticesSJ.add(vertex.toString());
    }
    StringJoiner edgesSJ = new StringJoiner(", ", "edges(", ")");
    for (Edge<V> edge : edges()) {
      edgesSJ.add(edge.toString());
    }
    StringJoiner sj = new StringJoiner(", ", className + "(", ")");
    sj.add(verticesSJ.toString());
    sj.add(edgesSJ.toString());
    return sj.toString();
  }
}
