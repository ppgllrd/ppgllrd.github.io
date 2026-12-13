package org.uma.ed.datastructures.graph;

import org.uma.ed.datastructures.dictionary.Dictionary;
import org.uma.ed.datastructures.dictionary.JDKHashDictionary;
import org.uma.ed.datastructures.set.JDKHashSet;
import org.uma.ed.datastructures.set.Set;

import java.util.Arrays;
import java.util.StringJoiner;

/**
 * An implementation of the {@link Graph} interface using an adjacency matrix.
 * <p>
 * Vertices occupy consecutive indices from 0 to numVertices - 1. A dictionary
 * maps vertices to indices, and an array maps indices back to vertices.
 * Removing a vertex moves the last vertex into the vacated position.
 * <p>The matrix is symmetric. Self-loops are not allowed.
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

  /** Number of occupied vertex positions. */
  private int numVertices;

  /* INVARIANT:
   * Occupied indices are exactly 0 through numVertices - 1.
   * The dictionary and vertex array are inverse mappings on occupied indices.
   * matrix[i][i] == false for every index i as no self-loops are allowed.
   * The matrix is square and symmetric; all cells outside the occupied
   * square are false, and unused vertex array positions are null.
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
    numVertices = 0;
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
  private void doubleCapacity() {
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


  /** {@inheritDoc} Time complexity: O(1). */
  @Override
  public boolean isEmpty() {
    return numVertices == 0;
  }

  /** {@inheritDoc} O(1) if no resizing is needed, or O(C^2) if capacity doubles. */
  @Override
  public void addVertex(V vertex) {
    if (vertexToIndex.isDefinedAt(vertex)) return;
    if (numVertices == matrix.length) doubleCapacity();
    vertexToIndex.insert(vertex, numVertices);
    indexToVertex[numVertices++] = vertex;
  }

  /** {@inheritDoc} Expected time complexity: O(1). */
  @Override
  public void addEdge(V vertex1, V vertex2) {
    Integer i = vertexToIndex.valueOf(vertex1);
    if (i == null) throw new GraphException("addEdge: vertex " + vertex1 + " is not in the graph.");
    Integer j = vertexToIndex.valueOf(vertex2);
    if (j == null) throw new GraphException("addEdge: vertex " + vertex2 + " is not in the graph.");
    if (vertex1.equals(vertex2)) {
      throw new GraphException("addEdge: self-loops are not allowed.");
    }
    matrix[i][j] = matrix[j][i] = true;
  }

  /** {@inheritDoc} Expected time complexity: O(1). */
  @Override
  public void deleteEdge(V vertex1, V vertex2) {
    Integer i = vertexToIndex.valueOf(vertex1);
    if (i != null) {
      Integer j = vertexToIndex.valueOf(vertex2);
      if (j != null) matrix[i][j] = matrix[j][i] = false;
    }
  }

  /**
   * {@inheritDoc}
   * <p> The last vertex is moved into the deleted vertex's position
   * to keep vertex indices consecutive.
   * <p> Expected time complexity: O(n).
   */
  @Override
  public void deleteVertex(V vertex) {
    Integer index = vertexToIndex.valueOf(vertex);
    if (index == null) return;

    int last = numVertices - 1;

    if (index != last) {
      V moved = indexToVertex[last];

      // Move the last vertex's adjacencies to the deleted vertex's position.
      for (int j = 0; j < last; j++) {
        if (j != index) {
          matrix[index][j] = matrix[last][j];
          matrix[j][index] = matrix[j][last];
        }
      }

      // Only  if self-loops were allowed; otherwise matrix[index][index] is already false
      // matrix[index][index] = matrix[last][last];

      // Update the vertex-to-index and index-to-vertex mappings.
      indexToVertex[index] = moved;
      vertexToIndex.insert(moved, index);
    }

    // Clear the last row and column, which are no longer occupied.
    for (int j = 0; j <= last; j++) {
      matrix[last][j] = matrix[j][last] = false;
    }

    // Remove the deleted vertex and release the last array position.
    vertexToIndex.delete(vertex);
    indexToVertex[last] = null;
    numVertices--;
  }

  /** {@inheritDoc} Returns an independent set. Expected time: O(n). */
  @Override
  public Set<V> vertices() {
    return JDKHashSet.from(vertexToIndex.keys());
  }

  /** {@inheritDoc} Each edge appears once. Expected time: O(n^2). */
  @Override
  public Set<Edge<V>> edges() {
    Set<Edge<V>> result = JDKHashSet.empty();
    for (int i = 0; i < numVertices; i++) {
      for (int j = i + 1; j < numVertices; j++) { // i + 1 as self-loops are not allowed
        if (matrix[i][j]) result.insert(Edge.of(indexToVertex[i], indexToVertex[j]));
      }
    }
    return result;
  }

  /** {@inheritDoc} Time complexity: O(1). */
  @Override
  public int numberOfVertices() { return numVertices; }

  /** {@inheritDoc} Time complexity: O(n^2). */
  @Override
  public int numberOfEdges() {
    int count = 0;
    for (int i = 0; i < numVertices; i++) {
      for (int j = i +  1; j < numVertices; j++) { // i + 1 as self-loops are not allowed
        if (matrix[i][j]) count++;
      }
    }
    return count;
  }

  /**
   * {@inheritDoc}
   * <p> Returns a new set of adjacent vertices.
   * <p> Time complexity: O(n), where n is the number of vertices.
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
    for (int j = 0; j < numVertices; j++) {
      if (matrix[index][j]) {
        result.insert(indexToVertex[j]);
      }
    }
    return result;
  }

  /**
   * {@inheritDoc}
   * <p> Time complexity: O(n), where n is the number of vertices.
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
    for (int j = 0; j < numVertices; j++) {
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
