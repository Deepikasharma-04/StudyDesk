import ResourcePage from "../components/ResourcePage.jsx";
const fields = [{ name: 'name', label: 'Subject name', required: true }, { name: 'code', label: 'Subject code', required: true }, { name: 'faculty', label: 'Faculty name' }, { name: 'description', label: 'Description', type: 'textarea', wide: true }];
export default () => <ResourcePage resource="subjects" label="subject" fields={fields} detailLinks />;
