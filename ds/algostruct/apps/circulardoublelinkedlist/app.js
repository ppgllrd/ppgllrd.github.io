(function (root) {
  const AlgoStruct = root.AlgoStruct;
  AlgoStruct.registerApp(
    'circulardoublelinkedlist',
    AlgoStruct.ui.createLinkedJavaWorkspace(AlgoStruct.domains.circulardoublelinkedlist, 'circularDouble')
  );
})(globalThis);
