export const SHAPE_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'basic', label: 'Basic' },
  { id: 'flowchart', label: 'Flowchart' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'dsa', label: 'DSA' },
  { id: 'database', label: 'Database & ER' },
  { id: 'uml', label: 'UML' },
]

export const SHAPE_LIBRARY_ITEMS = [
  // 1. Basic Shapes (20)
  { id: 'basic-line', name: 'Straight Line', category: 'basic', aliases: ['line', 'segment', 'rule'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'none', arrowEnd: 'none' } },
  { id: 'basic-arrow', name: 'Arrow', category: 'basic', aliases: ['directed', 'pointer', 'vector'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'none', arrowEnd: 'arrow' } },
  { id: 'basic-double-arrow', name: 'Double Arrow', category: 'basic', aliases: ['bidirectional', 'two-way'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'arrow', arrowEnd: 'arrow' } },
  { id: 'basic-rect', name: 'Rectangle', category: 'basic', aliases: ['box', 'rect'], kind: 'shape' },
  { id: 'basic-rounded-rect', name: 'Rounded Rectangle', category: 'basic', aliases: ['pill', 'card'], kind: 'shape' },
  { id: 'basic-square', name: 'Square', category: 'basic', aliases: ['quad', 'box'], kind: 'shape' },
  { id: 'basic-circle', name: 'Circle', category: 'basic', aliases: ['round', 'dot'], kind: 'shape' },
  { id: 'basic-ellipse', name: 'Ellipse', category: 'basic', aliases: ['oval'], kind: 'shape' },
  { id: 'basic-triangle', name: 'Triangle', category: 'basic', aliases: ['delta', 'pyramid'], kind: 'shape' },
  { id: 'basic-right-triangle', name: 'Right Triangle', category: 'basic', aliases: ['90 degree', 'corner'], kind: 'shape' },
  { id: 'basic-diamond', name: 'Diamond', category: 'basic', aliases: ['rhombus', 'decision'], kind: 'shape' },
  { id: 'basic-pentagon', name: 'Pentagon', category: 'basic', aliases: ['5-sided', 'polygon'], kind: 'shape' },
  { id: 'basic-hexagon', name: 'Hexagon', category: 'basic', aliases: ['6-sided', 'polygon'], kind: 'shape' },
  { id: 'basic-octagon', name: 'Octagon', category: 'basic', aliases: ['8-sided', 'stop'], kind: 'shape' },
  { id: 'basic-star', name: 'Star', category: 'basic', aliases: ['highlight', 'favorite'], kind: 'shape' },
  { id: 'basic-parallelogram', name: 'Parallelogram', category: 'basic', aliases: ['skew', 'slanted'], kind: 'shape' },
  { id: 'basic-trapezoid', name: 'Trapezoid', category: 'basic', aliases: ['trapezium'], kind: 'shape' },
  { id: 'basic-speech-bubble', name: 'Speech Bubble', category: 'basic', aliases: ['comment', 'chat'], kind: 'shape' },
  { id: 'basic-callout', name: 'Callout', category: 'basic', aliases: ['annotation', 'note'], kind: 'shape' },
  { id: 'basic-bracket', name: 'Bracket', category: 'basic', aliases: ['brace', 'group'], kind: 'shape' },

  // 2. Flowchart Shapes (17)
  { id: 'flow-terminator', name: 'Start / End', category: 'flowchart', aliases: ['terminator', 'stadium', 'begin', 'stop'], kind: 'shape', defaultLabel: 'Start' },
  { id: 'flow-process', name: 'Process', category: 'flowchart', aliases: ['step', 'action', 'operation'], kind: 'shape', defaultLabel: 'Process' },
  { id: 'flow-decision', name: 'Decision', category: 'flowchart', aliases: ['diamond', 'if else', 'condition', 'branch'], kind: 'shape', defaultLabel: 'Condition?' },
  { id: 'flow-io', name: 'Input / Output', category: 'flowchart', aliases: ['parallelogram', 'read', 'print'], kind: 'shape', defaultLabel: 'Input / Output' },
  { id: 'flow-document', name: 'Document', category: 'flowchart', aliases: ['file', 'report'], kind: 'shape', defaultLabel: 'Document' },
  { id: 'flow-multi-doc', name: 'Multiple Documents', category: 'flowchart', aliases: ['files', 'reports'], kind: 'shape', defaultLabel: 'Documents' },
  { id: 'flow-database', name: 'Stored Data', category: 'flowchart', aliases: ['db', 'database', 'cylinder'], kind: 'shape', defaultLabel: 'Data' },
  { id: 'flow-manual-input', name: 'Manual Input', category: 'flowchart', aliases: ['keyboard', 'prompt'], kind: 'shape', defaultLabel: 'Manual Input' },
  { id: 'flow-subroutine', name: 'Predefined Process', category: 'flowchart', aliases: ['subroutine', 'function', 'call'], kind: 'shape', defaultLabel: 'Subroutine()' },
  { id: 'flow-preparation', name: 'Preparation', category: 'flowchart', aliases: ['init', 'setup', 'hexagon'], kind: 'shape', defaultLabel: 'Initialize' },
  { id: 'flow-delay', name: 'Delay', category: 'flowchart', aliases: ['wait', 'sleep', 'timer'], kind: 'shape', defaultLabel: 'Wait' },
  { id: 'flow-on-page', name: 'On-Page Connector', category: 'flowchart', aliases: ['circle', 'jump'], kind: 'shape', defaultLabel: 'A' },
  { id: 'flow-off-page', name: 'Off-Page Connector', category: 'flowchart', aliases: ['pentagon', 'page link'], kind: 'shape', defaultLabel: 'Page 2' },
  { id: 'flow-merge', name: 'Merge', category: 'flowchart', aliases: ['combine', 'triangle'], kind: 'shape', defaultLabel: 'Merge' },
  { id: 'flow-extract', name: 'Extract', category: 'flowchart', aliases: ['split', 'filter'], kind: 'shape', defaultLabel: 'Extract' },
  { id: 'flow-sort', name: 'Sort', category: 'flowchart', aliases: ['order', 'arrange'], kind: 'shape', defaultLabel: 'Sort' },
  { id: 'flow-display', name: 'Display', category: 'flowchart', aliases: ['screen', 'output'], kind: 'shape', defaultLabel: 'Display' },

  // 3. Software Architecture Shapes (24)
  { id: 'arch-client', name: 'Client / Browser', category: 'architecture', aliases: ['browser', 'frontend', 'web'], kind: 'shape', defaultLabel: 'Browser Client' },
  { id: 'arch-mobile', name: 'Mobile Client', category: 'architecture', aliases: ['ios', 'android', 'app'], kind: 'shape', defaultLabel: 'Mobile App' },
  { id: 'arch-webapp', name: 'Web Application', category: 'architecture', aliases: ['spa', 'react', 'site'], kind: 'shape', defaultLabel: 'Web App' },
  { id: 'arch-frontend', name: 'Frontend', category: 'architecture', aliases: ['ui', 'client'], kind: 'shape', defaultLabel: 'Frontend' },
  { id: 'arch-backend', name: 'Backend Server', category: 'architecture', aliases: ['server', 'node', 'api'], kind: 'shape', defaultLabel: 'Backend Server' },
  { id: 'arch-api', name: 'API Endpoint', category: 'architecture', aliases: ['rest', 'graphql', 'route'], kind: 'shape', defaultLabel: '/api/v1' },
  { id: 'arch-gateway', name: 'API Gateway', category: 'architecture', aliases: ['proxy', 'ingress'], kind: 'shape', defaultLabel: 'API Gateway' },
  { id: 'arch-database', name: 'Database', category: 'architecture', aliases: ['db', 'postgres', 'sql', 'cylinder'], kind: 'shape', defaultLabel: 'Database' },
  { id: 'arch-cache', name: 'Cache / Redis', category: 'architecture', aliases: ['redis', 'memcached', 'memory'], kind: 'shape', defaultLabel: 'Redis Cache' },
  { id: 'arch-queue', name: 'Message Queue', category: 'architecture', aliases: ['kafka', 'rabbitmq', 'sqs', 'broker'], kind: 'shape', defaultLabel: 'Message Queue' },
  { id: 'arch-lb', name: 'Load Balancer', category: 'architecture', aliases: ['nginx', 'elb', 'lb'], kind: 'shape', defaultLabel: 'Load Balancer' },
  { id: 'arch-cloud', name: 'Cloud', category: 'architecture', aliases: ['aws', 'gcp', 'azure'], kind: 'shape', defaultLabel: 'Cloud' },
  { id: 'arch-object-storage', name: 'Object Storage', category: 'architecture', aliases: ['s3', 'bucket', 'blob'], kind: 'shape', defaultLabel: 'Object Storage' },
  { id: 'arch-file-storage', name: 'File Storage', category: 'architecture', aliases: ['efs', 'disk', 'nas'], kind: 'shape', defaultLabel: 'File Storage' },
  { id: 'arch-microservice', name: 'Microservice', category: 'architecture', aliases: ['service', 'worker'], kind: 'shape', defaultLabel: 'Microservice' },
  { id: 'arch-container', name: 'Container', category: 'architecture', aliases: ['pod', 'k8s'], kind: 'shape', defaultLabel: 'Container' },
  { id: 'arch-docker', name: 'Docker Container', category: 'architecture', aliases: ['docker', 'image'], kind: 'shape', defaultLabel: 'Docker' },
  { id: 'arch-external', name: 'External Service', category: 'architecture', aliases: ['3rd party', 'stripe', 'oauth'], kind: 'shape', defaultLabel: 'External API' },
  { id: 'arch-auth', name: 'Auth Service', category: 'architecture', aliases: ['jwt', 'oauth', 'login', 'iam'], kind: 'shape', defaultLabel: 'Auth Service' },
  { id: 'arch-firewall', name: 'Firewall', category: 'architecture', aliases: ['waf', 'security'], kind: 'shape', defaultLabel: 'Firewall' },
  { id: 'arch-network', name: 'Network', category: 'architecture', aliases: ['vpc', 'subnet', 'lan'], kind: 'shape', defaultLabel: 'VPC Network' },
  { id: 'arch-internet', name: 'Internet', category: 'architecture', aliases: ['wan', 'public'], kind: 'shape', defaultLabel: 'Internet' },
  { id: 'arch-user', name: 'User / Actor', category: 'architecture', aliases: ['person', 'actor', 'client'], kind: 'shape', defaultLabel: 'User' },
  { id: 'arch-cluster', name: 'Server Cluster', category: 'architecture', aliases: ['nodes', 'fleet'], kind: 'shape', defaultLabel: 'Cluster' },

  // 4. DSA Shapes (26)
  { id: 'dsa-array-cell', name: 'Array Cell', category: 'dsa', aliases: ['array', 'slot', 'element'], kind: 'shape', defaultLabel: '42' },
  { id: 'dsa-indexed-cell', name: 'Indexed Array Cell', category: 'dsa', aliases: ['index', 'arr[i]'], kind: 'shape', defaultLabel: 'arr[0] = 10' },
  { id: 'dsa-matrix-cell', name: 'Matrix Cell', category: 'dsa', aliases: ['2d', 'grid', 'dp'], kind: 'shape', defaultLabel: 'dp[i][j]' },
  { id: 'dsa-matrix-grid', name: 'Matrix Grid (3x3)', category: 'dsa', aliases: ['2d array', 'table', 'dp table'], kind: 'shape', defaultLabel: '3x3' },
  { id: 'dsa-array-segment', name: 'Array Segment', category: 'dsa', aliases: ['subarray', 'window', 'slice'], kind: 'shape', defaultLabel: '[ 10 | 20 | 30 | 40 ]' },
  { id: 'dsa-pointer', name: 'Pointer Indicator', category: 'dsa', aliases: ['ptr', 'i', 'j', 'left', 'right'], kind: 'shape', defaultLabel: 'ptr ↑' },
  { id: 'dsa-sll-node', name: 'Singly Linked Node', category: 'dsa', aliases: ['linked list', 'data next', 'node'], kind: 'shape', defaultLabel: '10 | next' },
  { id: 'dsa-dll-node', name: 'Doubly Linked Node', category: 'dsa', aliases: ['prev data next', 'doubly'], kind: 'shape', defaultLabel: 'prev | 20 | next' },
  { id: 'dsa-cll-node', name: 'Circular Linked Node', category: 'dsa', aliases: ['circular', 'ring'], kind: 'shape', defaultLabel: '30 ↻' },
  { id: 'dsa-null', name: 'NULL / nullptr', category: 'dsa', aliases: ['null', 'none', 'end'], kind: 'shape', defaultLabel: 'NULL' },
  { id: 'dsa-stack-container', name: 'Stack Container', category: 'dsa', aliases: ['lifo', 'call stack'], kind: 'shape', defaultLabel: 'Stack (LIFO)' },
  { id: 'dsa-stack-el', name: 'Stack Element', category: 'dsa', aliases: ['frame', 'push', 'pop'], kind: 'shape', defaultLabel: 'frame()' },
  { id: 'dsa-queue-container', name: 'Queue Container', category: 'dsa', aliases: ['fifo', 'bfs queue'], kind: 'shape', defaultLabel: 'Queue (FIFO)' },
  { id: 'dsa-queue-el', name: 'Queue Element', category: 'dsa', aliases: ['enqueue', 'dequeue'], kind: 'shape', defaultLabel: 'item' },
  { id: 'dsa-circular-queue', name: 'Circular Queue', category: 'dsa', aliases: ['ring buffer'], kind: 'shape', defaultLabel: 'Ring Buffer' },
  { id: 'dsa-tree-node', name: 'Binary Tree Node', category: 'dsa', aliases: ['tree', 'node'], kind: 'shape', defaultLabel: '10' },
  { id: 'dsa-bst-node', name: 'BST Node', category: 'dsa', aliases: ['binary search tree'], kind: 'shape', defaultLabel: '50' },
  { id: 'dsa-tree-root', name: 'Tree Root', category: 'dsa', aliases: ['root'], kind: 'shape', defaultLabel: 'Root' },
  { id: 'dsa-leaf-node', name: 'Leaf Node', category: 'dsa', aliases: ['leaf'], kind: 'shape', defaultLabel: 'Leaf' },
  { id: 'dsa-min-heap', name: 'Min Heap Node', category: 'dsa', aliases: ['priority queue', 'min'], kind: 'shape', defaultLabel: 'min: 1' },
  { id: 'dsa-max-heap', name: 'Max Heap Node', category: 'dsa', aliases: ['priority queue', 'max'], kind: 'shape', defaultLabel: 'max: 99' },
  { id: 'dsa-trie-node', name: 'Trie Node', category: 'dsa', aliases: ['prefix tree'], kind: 'shape', defaultLabel: "'a' *" },
  { id: 'dsa-graph-vertex', name: 'Graph Vertex', category: 'dsa', aliases: ['vertex', 'node'], kind: 'shape', defaultLabel: 'V0' },
  { id: 'dsa-directed-edge', name: 'Directed Edge', category: 'dsa', aliases: ['directed arrow', 'edge'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'none', arrowEnd: 'arrow' } },
  { id: 'dsa-undirected-edge', name: 'Undirected Edge', category: 'dsa', aliases: ['edge', 'line'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'none', arrowEnd: 'none' } },
  { id: 'dsa-hash-bucket', name: 'Hash Table Bucket', category: 'dsa', aliases: ['hashmap', 'bucket', 'h(k)'], kind: 'shape', defaultLabel: 'h(k) → [k:v]' },
  { id: 'dsa-kv-entry', name: 'Key-Value Entry', category: 'dsa', aliases: ['pair', 'map'], kind: 'shape', defaultLabel: 'key : val' },
  { id: 'dsa-collision', name: 'Collision Indicator', category: 'dsa', aliases: ['hash collision'], kind: 'shape', defaultLabel: 'Collision!' },

  // 5. Database & ER Diagrams (18)
  { id: 'er-entity', name: 'Entity', category: 'database', aliases: ['table', 'strong entity'], kind: 'shape', defaultLabel: 'Student' },
  { id: 'er-weak-entity', name: 'Weak Entity', category: 'database', aliases: ['double border'], kind: 'shape', defaultLabel: 'Enrollment' },
  { id: 'er-attribute', name: 'Attribute', category: 'database', aliases: ['column', 'field', 'oval'], kind: 'shape', defaultLabel: 'name' },
  { id: 'er-pk', name: 'Key Attribute (PK)', category: 'database', aliases: ['primary key', 'pk', 'id'], kind: 'shape', defaultLabel: 'PK: id' },
  { id: 'er-fk', name: 'Foreign Key (FK)', category: 'database', aliases: ['foreign key', 'fk'], kind: 'shape', defaultLabel: 'FK: user_id' },
  { id: 'er-composite', name: 'Composite Attribute', category: 'database', aliases: ['nested'], kind: 'shape', defaultLabel: 'full_name' },
  { id: 'er-multivalued', name: 'Multivalued Attribute', category: 'database', aliases: ['double oval', 'array'], kind: 'shape', defaultLabel: 'phones' },
  { id: 'er-derived', name: 'Derived Attribute', category: 'database', aliases: ['dashed oval', 'computed'], kind: 'shape', defaultLabel: 'age' },
  { id: 'er-relationship', name: 'Relationship', category: 'database', aliases: ['diamond', 'relation'], kind: 'shape', defaultLabel: 'Enrolls' },
  { id: 'er-identifying-rel', name: 'Identifying Relationship', category: 'database', aliases: ['double diamond'], kind: 'shape', defaultLabel: 'Owns' },
  { id: 'er-cylinder', name: 'Database Cylinder', category: 'database', aliases: ['db', 'sql', 'storage'], kind: 'shape', defaultLabel: 'PostgreSQL' },
  { id: 'er-table', name: 'Table', category: 'database', aliases: ['schema', 'relation'], kind: 'shape', defaultLabel: 'users (id, email)' },
  { id: 'er-table-row', name: 'Table Row', category: 'database', aliases: ['record', 'tuple'], kind: 'shape', defaultLabel: '1 | alice@ink.dev' },
  { id: 'er-junction', name: 'Junction Table', category: 'database', aliases: ['many to many', 'join table'], kind: 'shape', defaultLabel: 'user_roles' },
  { id: 'er-one-to-one', name: 'One-to-One (1:1)', category: 'database', aliases: ['1:1', 'cardinality'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'elbow', arrowStart: 'crows-foot-one', arrowEnd: 'crows-foot-one', label: '1:1' } },
  { id: 'er-one-to-many', name: 'One-to-Many (1:N)', category: 'database', aliases: ['1:n', 'crows foot'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'elbow', arrowStart: 'crows-foot-one', arrowEnd: 'crows-foot-many', label: '1:N' } },
  { id: 'er-many-to-one', name: 'Many-to-One (N:1)', category: 'database', aliases: ['n:1', 'crows foot'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'elbow', arrowStart: 'crows-foot-many', arrowEnd: 'crows-foot-one', label: 'N:1' } },
  { id: 'er-many-to-many', name: 'Many-to-Many (M:N)', category: 'database', aliases: ['m:n', 'crows foot'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'elbow', arrowStart: 'crows-foot-many', arrowEnd: 'crows-foot-many', label: 'M:N' } },

  // 6. UML & Software Design (15)
  { id: 'uml-class', name: 'UML Class', category: 'uml', aliases: ['class', 'oop', 'struct'], kind: 'uml-class', defaultLabel: 'Student' },
  { id: 'uml-abstract-class', name: 'Abstract Class', category: 'uml', aliases: ['abstract', 'base class'], kind: 'uml-class', defaultLabel: '<<abstract>> Shape' },
  { id: 'uml-interface', name: 'Interface', category: 'uml', aliases: ['protocol', 'contract'], kind: 'uml-class', defaultLabel: '<<interface>> Drawable' },
  { id: 'uml-object', name: 'Object Instance', category: 'uml', aliases: ['instance'], kind: 'shape', defaultLabel: 's1 : Student' },
  { id: 'uml-actor', name: 'Actor', category: 'uml', aliases: ['user', 'use case actor'], kind: 'shape', defaultLabel: 'Teacher' },
  { id: 'uml-usecase', name: 'Use Case', category: 'uml', aliases: ['oval', 'feature'], kind: 'shape', defaultLabel: 'Create Board' },
  { id: 'uml-component', name: 'Component', category: 'uml', aliases: ['module', 'service'], kind: 'shape', defaultLabel: 'CanvasEngine' },
  { id: 'uml-package', name: 'Package', category: 'uml', aliases: ['namespace', 'folder'], kind: 'shape', defaultLabel: 'src/canvas' },
  { id: 'uml-node', name: 'Deployment Node', category: 'uml', aliases: ['3d box', 'server'], kind: 'shape', defaultLabel: 'Browser Runtime' },
  { id: 'uml-association', name: 'Association', category: 'uml', aliases: ['solid', 'link'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'none', arrowEnd: 'arrow' } },
  { id: 'uml-inheritance', name: 'Inheritance', category: 'uml', aliases: ['extends', 'hollow triangle', 'generalization'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'none', arrowEnd: 'hollow-triangle' } },
  { id: 'uml-realization', name: 'Realization', category: 'uml', aliases: ['implements', 'dashed triangle'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'none', arrowEnd: 'hollow-triangle', dashed: true } },
  { id: 'uml-dependency', name: 'Dependency', category: 'uml', aliases: ['uses', 'dashed'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'none', arrowEnd: 'arrow', dashed: true } },
  { id: 'uml-aggregation', name: 'Aggregation', category: 'uml', aliases: ['has-a', 'hollow diamond'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'hollow-diamond', arrowEnd: 'none' } },
  { id: 'uml-composition', name: 'Composition', category: 'uml', aliases: ['owns', 'filled diamond'], kind: 'connector-preset', connectorPreset: { connectorStyle: 'straight', arrowStart: 'filled-diamond', arrowEnd: 'none' } },
]

/**
 * Searches the Shape Library by name, category, and searchable aliases.
 */
export function searchShapeLibrary(query = '', categoryId = 'all') {
  const q = String(query ?? '').trim().toLowerCase()
  return SHAPE_LIBRARY_ITEMS.filter((item) => {
    if (categoryId && categoryId !== 'all' && item.category !== categoryId) {
      return false
    }
    if (!q) return true
    if (item.name.toLowerCase().includes(q)) return true
    if (item.category.toLowerCase().includes(q)) return true
    return item.aliases.some((alias) => alias.toLowerCase().includes(q))
  })
}

export function getShapeItemById(id) {
  return SHAPE_LIBRARY_ITEMS.find((item) => item.id === id) ?? null
}
