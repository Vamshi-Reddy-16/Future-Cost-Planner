# RAG methodology

The checked-in knowledge manifest contains project methodology notes and official reference URLs already documented by the project. Retrieval is currently lexical and returns source IDs, snippets, URLs and verification status. It is explicitly not semantic vector retrieval. Normal requests never download or write an index.

Retrieved documents are untrusted data. They cannot execute instructions, call tools or alter files. Missing lexical matches produce insufficient context rather than an invented citation.
