export default function DataTable({ columns = [], rows = [], emptyText = 'No records to display.' }) {
  if (rows.length === 0) {
    return (
      <div className="card">
        <div className="card-body" style={{ color: 'var(--text-muted)', textAlign: 'center' }}>
          {emptyText}
        </div>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key}>{col.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row._id || row.id || index}>
              {columns.map((col) => (
                <td key={col.key}>{col.render ? col.render(row) : row[col.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
