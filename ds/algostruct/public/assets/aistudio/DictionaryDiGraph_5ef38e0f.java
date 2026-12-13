package org.uma.ed.datastructures.graph;

import org.uma.ed.datastructures.dictionary.Dictionary;
import org.uma.ed.datastructures.dictionary.HashDictionary;
import org.uma.ed.datastructures.set.HashSet;
import org.uma.ed.datastructures.set.Set;

import java.util.StringJoiner;

/**
 * An implementation of the {@link DiGraph} interface using an adjacency list representation.
 * <p>
 * The adjacency list is stored in a {@link Dictionary}, where each key is a vertex,
 * and the corresponding value is a {@link Set} of its successor vertices (i.e., the
 * vertices reachable via a direct outgoing edge).
 * <p>
 * This representation is efficient for sparse graphs.
 *
 * @param <V> The type of the vertices in the graph.
 *
 * @author Pepe Gallardo, Data Structures, Grado en Informática. UMA.
 */
public class DictionaryDiGraph<V> implements DiGraph<V> {

  /**
   * The core data structure: a dictionary mapping each vertex to its set of successors.
   */
  private final Dictionary<V, Set<V>> successorsOf;

  /**
   * Constructs an empty {@code DictionaryDiGraph}.
   */
  public DictionaryDiGraph() {
    this.successorsOf = HashDictionary.empty();
  }

  /**
   * Creates an empty directed graph.
   *
   * @param <V> Type for vertices in the graph.
   * @return An empty {@code DictionaryDiGraph}.
   */
  public static <V> DictionaryDiGraph<V> empty() {
    return new DictionaryDiGraph<>();
  }

  /**
   * Creates a new {@code DictionaryDiGraph} with a given set of vertices and edges.
   *
   * @param <V>      The type for vertices.
   * @param vertices The initial set of vertices.
   * @param edges    The initial set of directed edges.
   * @return A new {@code DictionaryDiGraph} populated with the given data.
   */
  public static <V> DictionaryDiGraph<V> of(Set<V> vertices, Set<DiEdge<V>> edges) {
    DictionaryDiGraph<V> diGraph = new DictionaryDiGraph<>();
    for (V vertex : vertices) {
      diGraph.addVertex(vertex);
    }
    for (DiEdge<V> edge : edges) {
      diGraph.addDiEdge(edge.source(), edge.destination());
    }
    return diGraph;
  }

  /**
   * Creates a new {@code DictionaryDiGraph} that is a copy of the given directed graph.
   *
   * @param <V>     The type for vertices.
   * @param diGraph The directed graph to be copied.
   * @return A new {@code DictionaryDiGraph} with the same vertices and edges.
   */
  public static <V> DictionaryDiGraph<V> copyOf(DiGraph<V> diGraph) {
    return of(diGraph.vertices(), diGraph.edges());
  }

  @Override
  public boolean isEmpty() {
    return successorsOf.isEmpty();
  }

  @Override
  public void addVertex(V vertex) {
    if (!successorsOf.isDefinedAt(vertex)) {
      successorsOf.insert(vertex, HashSet.empty());
    }
  }

  @Override
  public void addDiEdge(V source, V destination) {
    if (!successorsOf.isDefinedAt(destination)) {
      throw new GraphException("addDiEdge: destination vertex " + destination + " is not in the graph.");
    }
    Set<V> successors = successorsOf.valueOf(source);
    if (successors == null) {
      throw new GraphException("addDiEdge: source vertex " + source + " is not in the graph.");
    }
    successors.insert(destination);
  }

  @Override
  public void deleteDiEdge(V source, V destination) {
    Set<V> successors = successorsOf.valueOf(source);
    if (successors != null) {
      successors.delete(destination);
    }
  }

  @Override
  public void deleteVertex(V vertex) {
    // Remove the vertex and its outgoing edges.
    successorsOf.delete(vertex);

    // Remove all incoming edges to the specified vertex by iterating through all other vertices.
    for (Set<V> successors : successorsOf.values()) {
      successors.delete(vertex);
    }
  }

  @Override
  public Set<V> vertices() {
    return HashSet.from(successorsOf.keys());
  }

  @Override
  public Set<DiEdge<V>> edges() {
    Set<DiEdge<V>> edgesSet = HashSet.empty();
    for (Dictionary.Entry<V, Set<V>> entry : successorsOf.entries()) {
      V source = entry.key();
      Set<V> successors = entry.value();
      for (V destination : successors) {
        edgesSet.insert(DiEdge.of(source, destination));
      }
    }
    return edgesSet;
  }

  @Override
  public int numberOfVertices() {
    return successorsOf.size();
  }

  @Override
  public int numberOfEdges() {
    int count = 0;
    for (Set<V> successors : successorsOf.values()) {
      count += successors.size();
    }
    return count;
  }

  @Override
  public Set<V> successors(V source) {
    Set<V> successors = successorsOf.valueOf(source);
    if (successors == null) {
      throw new GraphException("successors: vertex " + source + " is not in the graph.");
    }
    // Could return a defensive copy.
    return successors;
  }

  @Override
  public Set<V> predecessors(V destination) {
    if (!successorsOf.isDefinedAt(destination)) {
      throw new GraphException("predecessors: vertex " + destination + " is not in the graph.");
    }
    Set<V> predecessorsSet = HashSet.empty();
    for (Dictionary.Entry<V, Set<V>> entry : successorsOf.entries()) {
      V source = entry.key();
      Set<V> successors = entry.value();
      if (successors.contains(destination)) {
        predecessorsSet.insert(source);
      }
    }
    return predecessorsSet;
  }

  @Override
  public int inDegree(V vertex) {
    if (!successorsOf.isDefinedAt(vertex)) {
      throw new GraphException("inDegree: vertex " + vertex + " is not in the graph.");
    }
    int count = 0;
    for (Set<V> successors : successorsOf.values()) {
      if (successors.contains(vertex)) {
        count++;
      }
    }
    return count;
  }

  @Override
  public int outDegree(V vertex) {
    Set<V> successors = successorsOf.valueOf(vertex);
    if (successors == null) {
      throw new GraphException("outDegree: vertex " + vertex + " is not in the graph.");
    }
    return successors.size();
  }

  @Override
  public String toString() {
    String className = getClass().getSimpleName();

    StringJoiner verticesSJ = new StringJoiner(", ", "vertices(", ")");
    for (V vertex : this.vertices()) {
      verticesSJ.add(vertex.toString());
    }

    StringJoiner edgesSJ = new StringJoiner(", ", "edges(", ")");
    for (DiEdge<V> edge : this.edges()) {
      edgesSJ.add(edge.toString());
    }

    StringJoiner sj = new StringJoiner(", ", className + "(", ")");
    sj.add(verticesSJ.toString());
    sj.add(edgesSJ.toString());
    return sj.toString();
  }
}