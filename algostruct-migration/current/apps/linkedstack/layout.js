(function (root) {
  const domain = root.AlgoStruct.domains.linkedstack;

  domain.layout = root.AlgoStruct.core.linkedJavaPort.layout(false);
  domain.themes = root.AlgoStruct.core.linkedJavaPort.themes;
})(globalThis);