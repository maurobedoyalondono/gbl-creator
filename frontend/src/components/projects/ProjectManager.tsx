'use client';

import React, { useState } from 'react';
import { useModelStore } from '@/stores/modelStore';
import { ConfirmModal } from '@/components/ui/Modal';
import { useToast } from '@/hooks/useToast';

export default function ProjectManager() {
  const [showNewProject, setShowNewProject] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  
  const {
    projects,
    currentProject,
    createProject,
    selectProject,
    deleteProject
  } = useModelStore();
  
  const { showSuccess, showError, showInfo } = useToast();

  const handleCreateProject = () => {
    if (projectName.trim()) {
      const projectId = createProject(projectName.trim(), projectDescription.trim());
      showSuccess('Project Created', `"${projectName}" has been created successfully`);
      setProjectName('');
      setProjectDescription('');
      setShowNewProject(false);
    }
  };
  
  const handleDeleteProject = (projectId: string, projectName: string) => {
    deleteProject(projectId);
    showInfo('Project Deleted', `"${projectName}" has been removed`);
    setDeleteConfirm(null);
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Projects</h3>
        <button
          onClick={() => setShowNewProject(!showNewProject)}
          className="px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
        >
          {showNewProject ? 'Cancel' : 'New Project'}
        </button>
      </div>

      {/* New Project Form */}
      {showNewProject && (
        <div className="mb-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
          <input
            type="text"
            placeholder="Project Name"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            className="w-full px-3 py-2 mb-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          />
          <textarea
            placeholder="Description (optional)"
            value={projectDescription}
            onChange={(e) => setProjectDescription(e.target.value)}
            className="w-full px-3 py-2 mb-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white h-20 resize-none"
          />
          <button
            onClick={handleCreateProject}
            disabled={!projectName.trim()}
            className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:bg-gray-400"
          >
            Create Project
          </button>
        </div>
      )}

      {/* Project List */}
      <div className="space-y-2">
        {projects.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400 text-center py-4">
            No projects yet. Create your first project to get started.
          </p>
        ) : (
          projects.map((project) => (
            <div
              key={project.id}
              className={`p-3 rounded-lg border-2 transition-all cursor-pointer ${
                currentProject?.id === project.id
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
              onClick={() => selectProject(project.id)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h4 className="font-medium text-gray-900 dark:text-white">
                    {project.name}
                  </h4>
                  {project.description && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      {project.description}
                    </p>
                  )}
                  <div className="flex items-center gap-4 mt-2 text-xs text-gray-500 dark:text-gray-500">
                    <span>{project.images.length} images</span>
                    <span>{project.models.length} models</span>
                    <span>{new Date(project.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                {currentProject?.id === project.id && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteConfirm(project.id);
                    }}
                    className="ml-2 p-1.5 text-red-600 hover:bg-red-100 dark:hover:bg-red-900/20 rounded transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Current Project Indicator */}
      {currentProject && (
        <div className="mt-4 p-3 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
          <p className="text-sm text-blue-800 dark:text-blue-300">
            Active: <strong>{currentProject.name}</strong>
          </p>
        </div>
      )}
      
      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteConfirm !== null}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => {
          const project = projects.find(p => p.id === deleteConfirm);
          if (project) {
            handleDeleteProject(project.id, project.name);
          }
        }}
        title="Delete Project"
        message={`Are you sure you want to delete "${projects.find(p => p.id === deleteConfirm)?.name}"? This will permanently remove all images and models associated with this project.`}
        confirmText="Delete Project"
        cancelText="Cancel"
        variant="danger"
      />
    </div>
  );
}