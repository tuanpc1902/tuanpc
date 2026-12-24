import { memo, useState, useMemo } from 'react';
import { Card, Form, Input, Button, message, Space, Divider, Switch, InputNumber, theme } from 'antd';
import { SaveOutlined, ReloadOutlined, ThunderboltOutlined, EditOutlined } from '@ant-design/icons';
import { useDataContext } from '~alias~/contexts/DataContext';
import { useAdminT } from '~alias~/lib/adminStrings';
import './StatsManager.styles.scss';

function StatsManager() {
  const ta = useAdminT();
  const { token } = theme.useToken();
  const { constants, updateConstants, projects } = useDataContext();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  
  // Watch form values for real-time preview
  const watchedValues = Form.useWatch([], form) || {};
  
  // Calculate auto values
  const autoValues = useMemo(() => {
    const startYear = parseInt(watchedValues.STAT_START_YEAR || constants.STAT_START_YEAR || '2022', 10);
    const currentYear = new Date().getFullYear();
    const yearsExperience = Math.max(0, currentYear - startYear);
    
    const visibleProjects = projects.filter(p => !p.hidden);
    const projectsCount = visibleProjects.length;
    
    const uniqueTags = new Set<string>();
    visibleProjects.forEach(project => {
      project.tags.forEach(tag => uniqueTags.add(tag));
    });
    const techCount = uniqueTags.size;
    
    return {
      years: yearsExperience === 0 ? '<1' : `${yearsExperience}+`,
      projects: `${projectsCount}+`,
      technologies: `${techCount}+`,
    };
  }, [watchedValues.STAT_START_YEAR, constants.STAT_START_YEAR, projects]);

  const handleSave = async () => {
    try {
      setLoading(true);
      const values = await form.validateFields();
      
      // Convert boolean values to strings for Firebase
      const updateData = {
        ...values,
        STAT_PROJECTS_AUTO: values.STAT_PROJECTS_AUTO ? 'true' : 'false',
        STAT_TECHNOLOGIES_AUTO: values.STAT_TECHNOLOGIES_AUTO ? 'true' : 'false',
        STAT_START_YEAR: values.STAT_START_YEAR.toString(),
      };
      
      // Update each constant
      Object.entries(updateData).forEach(([key, value]) => {
        updateConstants(key, value as string);
      });

      message.success(
        ta('adminStatsUpdatedSuccessfully')
      );
    } catch (error) {
      message.error(
        ta('adminUpdateFailed')
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    form.setFieldsValue({
      STAT_START_YEAR: constants.STAT_START_YEAR || '2022',
      STAT_PROJECTS_AUTO: constants.STAT_PROJECTS_AUTO === 'true',
      STAT_PROJECTS_VALUE: constants.STAT_PROJECTS_VALUE || '10+',
      STAT_TECHNOLOGIES_AUTO: constants.STAT_TECHNOLOGIES_AUTO === 'true',
      STAT_TECHNOLOGIES_VALUE: constants.STAT_TECHNOLOGIES_VALUE || '15+',
      STAT_STATUS_VALUE: constants.STAT_STATUS_VALUE || 'Active',
    });
    message.info(ta('adminValuesReset'));
  };

  return (
    <div className="stats-manager">
      <Card
        title={
          <Space>
            <span className="title-icon">📊</span>
            <span>{ta('adminStatsManagement')}</span>
          </Space>
        }
        className="stats-manager-card"
      >
        <p className="stats-description">
          {ta('adminConfigureTheStatisticsValuesDisplayed')}
        </p>

        <Divider />

        <Form
          form={form}
          layout="vertical"
          initialValues={{
            STAT_START_YEAR: constants.STAT_START_YEAR || '2022',
            STAT_PROJECTS_AUTO: constants.STAT_PROJECTS_AUTO === 'true',
            STAT_PROJECTS_VALUE: constants.STAT_PROJECTS_VALUE || '10+',
            STAT_TECHNOLOGIES_AUTO: constants.STAT_TECHNOLOGIES_AUTO === 'true',
            STAT_TECHNOLOGIES_VALUE: constants.STAT_TECHNOLOGIES_VALUE || '15+',
            STAT_STATUS_VALUE: constants.STAT_STATUS_VALUE || 'Active',
          }}
        >
          <div className="stats-grid-form">
            {/* Years Configuration - Start Year */}
            <Form.Item
              name="STAT_START_YEAR"
              label={
                <Space>
                  <span>📅</span>
                  <span>{ta('adminStartYear')}</span>
                </Space>
              }
              rules={[
                {
                  required: true,
                  message: ta('adminPleaseEnterYear'),
                },
              ]}
              tooltip={ta('adminTheYearYouStartedWorking')}
            >
              <InputNumber
                placeholder="2022"
                size="large"
                min={1990}
                max={new Date().getFullYear()}
                style={{ width: '100%' }}
              />
            </Form.Item>

            {/* Projects Configuration */}
            <Form.Item
              label={
                <Space>
                  <span>📦</span>
                  <span>{ta('adminProjects')}</span>
                </Space>
              }
            >
              <Space orientation="vertical" style={{ width: '100%' }}>
                <Form.Item
                  name="STAT_PROJECTS_AUTO"
                  valuePropName="checked"
                  style={{ marginBottom: 8 }}
                >
                  <Space>
                    <Switch aria-label={ta('adminAutocountFromProjectList')} />
                    <ThunderboltOutlined style={{ color: watchedValues.STAT_PROJECTS_AUTO ? token.colorLink : token.colorTextTertiary }} />
                    <span style={{ fontSize: '13px', color: watchedValues.STAT_PROJECTS_AUTO ? token.colorLink : token.colorTextSecondary }}>
                      {ta('adminAutocountFromProjectList')}
                    </span>
                  </Space>
                </Form.Item>
                {watchedValues.STAT_PROJECTS_AUTO ? (
                  <div style={{ padding: '8px 12px', background: token.colorFillTertiary, borderRadius: '6px', fontSize: '13px' }}>
                    <Space>
                      <ThunderboltOutlined style={{ color: token.colorSuccess }} />
                      <span>{ta('adminAutoValue')}</span>
                      <strong style={{ color: token.colorLink }}>{autoValues.projects}</strong>
                    </Space>
                  </div>
                ) : (
                  <Form.Item
                    name="STAT_PROJECTS_VALUE"
                    rules={[
                      {
                        required: !watchedValues.STAT_PROJECTS_AUTO,
                        message: ta('adminPleaseEnterValue'),
                      },
                    ]}
                    style={{ marginBottom: 0 }}
                  >
                    <Input
                      placeholder="10+"
                      size="large"
                      maxLength={20}
                      prefix={<EditOutlined />}
                    />
                  </Form.Item>
                )}
              </Space>
            </Form.Item>

            {/* Technologies Configuration */}
            <Form.Item
              label={
                <Space>
                  <span>⭐</span>
                  <span>{ta('adminTechnologies')}</span>
                </Space>
              }
            >
              <Space orientation="vertical" style={{ width: '100%' }}>
                <Form.Item
                  name="STAT_TECHNOLOGIES_AUTO"
                  valuePropName="checked"
                  style={{ marginBottom: 8 }}
                >
                  <Space>
                    <Switch aria-label={ta('adminAutocountFromProjectTags')} />
                    <ThunderboltOutlined style={{ color: watchedValues.STAT_TECHNOLOGIES_AUTO ? token.colorLink : token.colorTextTertiary }} />
                    <span style={{ fontSize: '13px', color: watchedValues.STAT_TECHNOLOGIES_AUTO ? token.colorLink : token.colorTextSecondary }}>
                      {ta('adminAutocountFromProjectTags')}
                    </span>
                  </Space>
                </Form.Item>
                {watchedValues.STAT_TECHNOLOGIES_AUTO ? (
                  <div style={{ padding: '8px 12px', background: token.colorFillTertiary, borderRadius: '6px', fontSize: '13px' }}>
                    <Space>
                      <ThunderboltOutlined style={{ color: token.colorSuccess }} />
                      <span>{ta('adminAutoValue')}</span>
                      <strong style={{ color: token.colorLink }}>{autoValues.technologies}</strong>
                    </Space>
                  </div>
                ) : (
                  <Form.Item
                    name="STAT_TECHNOLOGIES_VALUE"
                    rules={[
                      {
                        required: !watchedValues.STAT_TECHNOLOGIES_AUTO,
                        message: ta('adminPleaseEnterValue'),
                      },
                    ]}
                    style={{ marginBottom: 0 }}
                  >
                    <Input
                      placeholder="15+"
                      size="large"
                      maxLength={20}
                      prefix={<EditOutlined />}
                    />
                  </Form.Item>
                )}
              </Space>
            </Form.Item>

            {/* Status - Always Manual */}
            <Form.Item
              name="STAT_STATUS_VALUE"
              label={
                <Space>
                  <span>🚀</span>
                  <span>{ta('adminStatus')}</span>
                </Space>
              }
              rules={[
                {
                  required: true,
                  message: ta('adminPleaseEnterValue'),
                },
              ]}
            >
              <Input
                placeholder="Active"
                size="large"
                maxLength={20}
              />
            </Form.Item>
          </div>

          <Divider />

          <div className="stats-actions">
            <Button
              type="default"
              icon={<ReloadOutlined />}
              onClick={handleReset}
              size="large"
            >
              {ta('adminReset')}
            </Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSave}
              loading={loading}
              size="large"
            >
              {ta('adminSaveChanges')}
            </Button>
          </div>
        </Form>

        <div className="stats-preview">
          <h2 className="preview-title">{ta('adminPreview')}</h2>
          <div className="preview-grid">
            <div className="preview-stat">
              <div className="preview-icon">📅</div>
              <div className="preview-value">{autoValues.years}</div>
              <div className="preview-label">
                {ta('adminYearsExperience')}
              </div>
              <div className="preview-mode">
                <ThunderboltOutlined style={{ fontSize: '12px', color: token.colorSuccess }} />
                <span style={{ fontSize: '12px', color: token.colorTextTertiary }}>
                  {ta('adminAuto')}
                </span>
              </div>
            </div>
            <div className="preview-stat">
              <div className="preview-icon">📦</div>
              <div className="preview-value">
                {watchedValues.STAT_PROJECTS_AUTO 
                  ? autoValues.projects 
                  : (watchedValues.STAT_PROJECTS_VALUE || constants.STAT_PROJECTS_VALUE || '10+')}
              </div>
              <div className="preview-label">
                {ta('adminProjects')}
              </div>
              <div className="preview-mode">
                {watchedValues.STAT_PROJECTS_AUTO ? (
                  <>
                    <ThunderboltOutlined style={{ fontSize: '12px', color: token.colorSuccess }} />
                    <span style={{ fontSize: '12px', color: token.colorTextTertiary }}>
                      {ta('adminAuto')}
                    </span>
                  </>
                ) : (
                  <>
                    <EditOutlined style={{ fontSize: '12px', color: token.colorLink }} />
                    <span style={{ fontSize: '12px', color: token.colorTextTertiary }}>
                      {ta('adminManual')}
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="preview-stat">
              <div className="preview-icon">⭐</div>
              <div className="preview-value">
                {watchedValues.STAT_TECHNOLOGIES_AUTO 
                  ? autoValues.technologies 
                  : (watchedValues.STAT_TECHNOLOGIES_VALUE || constants.STAT_TECHNOLOGIES_VALUE || '15+')}
              </div>
              <div className="preview-label">
                {ta('adminTechnologies')}
              </div>
              <div className="preview-mode">
                {watchedValues.STAT_TECHNOLOGIES_AUTO ? (
                  <>
                    <ThunderboltOutlined style={{ fontSize: '12px', color: token.colorSuccess }} />
                    <span style={{ fontSize: '12px', color: token.colorTextTertiary }}>
                      {ta('adminAuto')}
                    </span>
                  </>
                ) : (
                  <>
                    <EditOutlined style={{ fontSize: '12px', color: token.colorLink }} />
                    <span style={{ fontSize: '12px', color: token.colorTextTertiary }}>
                      {ta('adminManual')}
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="preview-stat">
              <div className="preview-icon">🚀</div>
              <div className="preview-value">
                {watchedValues.STAT_STATUS_VALUE || constants.STAT_STATUS_VALUE || 'Active'}
              </div>
              <div className="preview-label">
                {ta('adminStatus')}
              </div>
              <div className="preview-mode">
                <EditOutlined style={{ fontSize: '12px', color: token.colorLink }} />
                <span style={{ fontSize: '12px', color: token.colorTextTertiary }}>
                  {ta('adminManual')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default memo(StatsManager);
