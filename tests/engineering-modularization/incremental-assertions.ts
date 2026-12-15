import type { AuthoringProjectIndex } from '../../src/data-services/authoring/authoring-project-index';
import type { ProjectRead, SourcePoint } from '../../src/data-services/datapack/project-source';

/** Normalize only the fresh report/occurrence identities; never reorder arrays. */
export function describeProject(project: ProjectRead) {
  const { counts: _counts, project: _project, packageRef, ...rest } = project;
  const local = (point: SourcePoint) => {
    if (point.packageRef !== packageRef) throw new Error('Foreign package reference in project');
    return { ...point, packageRef: 'self' };
  };
  return {
    ...rest,
    definitions: rest.definitions.map(row => ({ ...row, source: local(row.source) })),
    diagnostics: rest.diagnostics.map(d => ({
      ...local(d), ...(d.related ? { related: d.related.map(local) } : {}),
    })),
  };
}

export function declarationsForTesting(index: AuthoringProjectIndex) {
  const packages = new Map(index.coverage.projects.map(project => [project.packageRef, project.modName]));
  return {
    coverage: index.coverage.projects.map(({ packageRef:_id, diagnostics:_diagnostics, ...project }) => project),
    problems: index.link?.problems.map(problem => problem.code),
    rows: index.catalog.declarations.map(row => {
      const refs = index.references(row);
      const address = (point: SourcePoint) => {
        if (point.packageRef !== undefined && !packages.has(point.packageRef)) throw new Error('Foreign reference point');
        return { ...point, packageRef: point.packageRef === undefined ? undefined : packages.get(point.packageRef) };
      };
      const ref = (relation: typeof refs.incoming[number]) => ({
        status:relation.status, confidence:relation.confidence, relation:relation.relation, scope:relation.scope,
        value:relation.value, raw:relation.rawValue, targetKinds:relation.targetKinds,
        from:address(relation.source.source), context:relation.context && address(relation.context.source),
        candidates:relation.candidates.map(candidate => address(candidate.point.source)),
      });
      return { source: address(row.record.source), key:row.key, name:row.name, state:row.state, table:row.record.table,
        reason:index.link?.reason.get(row), in:refs.incoming.map(ref), out:refs.outgoing.map(ref) };
    }),
  };
}
